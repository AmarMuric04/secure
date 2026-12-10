import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createRecordId } from "crypto-service";
import {
	createCategory,
	createPasswordEntry,
	deleteCategory,
	deletePasswordEntry,
	migrateVault,
	restorePasswordEntry,
	retirePreviousKeys,
	updateCategory,
	updateEntryPayloads,
	updatePasswordEntry,
} from "secure-service";

import { readRecoverySalts, recoverEntries } from "../../service/entryRecovery";
import { REQUEST_BATCH_LIMITS, toSizedBatches } from "../../service/batches";
import {
	hidePrivateEntries,
	PRIVATE_OPEN_MS,
} from "../../service/privateCategories";
import { assertStrongMasterPassword } from "../../service/passwordStrength";
import {
	type decryptVault,
	sealCategory,
	sealEntry,
} from "../../service/vaultEntries";
import { buildFormatMigration, resealEntry } from "../../service/vaultFormat";
import {
	createMasterPassword,
	openWithPassword,
} from "../../service/vaultKeys";
import {
	forgetPreviousKeys,
	getKeyEpoch,
	hasPreviousKeys,
	openVault,
	closePrivateCategories,
	openPrivateCategories,
	usePrivateClosesAt,
	useIsVaultUnlocked,
	useVaultGeneration,
} from "../../vaultSession";
import { lockVault } from "../lock/purgeSensitiveState";
import { useIsOffline } from "../offline/hooks";
import { sendOrQueue } from "../offline/outbox";
import { fetchUnlockableVaultKeys } from "./fetchLatestVaultKeys";
import { vaultKeysQueryOptions, vaultQueryOptions } from "./queryOptions";

const VAULT_QUERY_KEY = ["vault"];

const useVault = ({
	includeDeleted,
	includePrivate = false,
}: {
	includeDeleted: boolean;
	includePrivate?: boolean;
}) => {
	const generation = useVaultGeneration();
	const isUnlocked = useIsVaultUnlocked();
	const arePrivateOpen = usePrivateClosesAt() !== null;

	return useQuery({
		...vaultQueryOptions({ includeDeleted, generation }),
		enabled: isUnlocked,
		select:
			includePrivate || arePrivateOpen ? undefined : hidePrivateEntries,
	});
};

const openPrivateForAWhile = () => openPrivateCategories(PRIVATE_OPEN_MS);

const usePrivateCategories = () => {
	const closesAt = usePrivateClosesAt();

	return {
		isOpen: closesAt !== null,
		closesAt,
		openDurationMs: PRIVATE_OPEN_MS,
		open: openPrivateForAWhile,
		close: closePrivateCategories,
	};
};

const useVaultKeys = ({ enabled }: { enabled: boolean }) =>
	useQuery({ ...vaultKeysQueryOptions(), enabled });

const useVaultLock = () => {
	const queryClient = useQueryClient();
	const isUnlocked = useIsVaultUnlocked();

	const lock = () => lockVault(queryClient);

	return { isUnlocked, lock };
};

const useUnlockVault = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (password: string) => {
			openVault(
				await openWithPassword({
					password,
					keys: await fetchUnlockableVaultKeys(queryClient),
				}),
			);
		},
	});
};

const useCreateMasterPassword = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (password: string) => {
			await assertStrongMasterPassword(password);
			openVault(await createMasterPassword(password));
		},
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: vaultKeysQueryOptions().queryKey,
			}),
	});
};

const useInvalidatingMutation = <Variables, Result>(
	mutationFn: (variables: Variables) => Promise<Result>,
) => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn,
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: VAULT_QUERY_KEY }),
	});
};

const useCreatePassword = () => {
	const queryClient = useQueryClient();

	return useInvalidatingMutation(
		async (entry: Parameters<typeof sealEntry>[0]["entry"]) => {
			const { id, ...payload } = await sealEntry({
				id: createRecordId(),
				entry,
				lastUsedAt: null,
				passwordChangedAt: new Date().toISOString(),
			});

			await sendOrQueue({
				queryClient,
				send: () => createPasswordEntry({ id, ...payload }),
				toOperation: (base) => ({
					...base,
					kind: "create",
					entryId: id,
					baseRevision: null,
					payload,
				}),
			});
		},
	);
};

const readCachedEntry = ({
	queryClient,
	id,
}: {
	queryClient: ReturnType<typeof useQueryClient>;
	id: string;
}) =>
	queryClient
		.getQueriesData<Awaited<ReturnType<typeof decryptVault>>>({
			queryKey: VAULT_QUERY_KEY,
		})
		.flatMap(([, data]) => data?.passwords ?? [])
		.find((candidate) => candidate.id === id);

const useUpdatePassword = () => {
	const queryClient = useQueryClient();

	return useMutation({
		scope: { id: "updatePassword" },
		mutationFn: async (
			entry: Parameters<typeof sealEntry>[0]["entry"] & {
				id: string;
				revision: number;
				lastUsedAt: string | null;
				passwordChangedAt: string | null;
			},
		) => {
			const previous = readCachedEntry({ queryClient, id: entry.id });

			const isPasswordChanged =
				!previous || previous.password !== entry.password;
			const { id, ...payload } = await sealEntry({
				id: entry.id,
				entry,
				lastUsedAt: entry.lastUsedAt,
				passwordChangedAt: isPasswordChanged
					? new Date().toISOString()
					: entry.passwordChangedAt,
			});

			await sendOrQueue({
				queryClient,
				send: () =>
					updatePasswordEntry({
						id,
						...payload,
						expectedRevision: entry.revision,
					}),
				toOperation: (base) => ({
					...base,
					kind: "update",
					entryId: id,
					baseRevision: entry.revision,
					payload,
					conflictCopyId: createRecordId(),
				}),
			});
		},
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: VAULT_QUERY_KEY }),
	});
};

const useRecoverEntries = () => {
	const queryClient = useQueryClient();

	return useInvalidatingMutation(
		async ({
			password,
			email,
			entries,
		}: {
			password: string;
			email: string;
			entries: Awaited<ReturnType<typeof decryptVault>>["undecryptable"];
		}) => {
			const keys = await queryClient.fetchQuery(vaultKeysQueryOptions());

			if (keys.isSavedCopy) {
				throw new Error("Connect to the internet to recover entries.");
			}

			const recovered = await recoverEntries({
				password,
				salts: readRecoverySalts({ email, accountSalt: keys.salt }),
				entries,
			});

			const resealed = await Promise.all(
				recovered.map(async ({ entry, secrets }) => {
					const { encryptedData, iv, keyEpoch } = await sealEntry({
						id: entry.id,
						entry: {
							...secrets,
							categoryId: entry.categoryId,
							tags: entry.tags,
							favorite: entry.favorite,
							isCompromised: entry.isCompromised,
							requiresPasskey: false,
						},
						lastUsedAt: entry.lastUsedAt,
						passwordChangedAt: entry.passwordChangedAt,
					});

					return {
						id: entry.id,
						expectedRevision: entry.revision,
						encryptedData,
						iv,
						keyEpoch,
					};
				}),
			);
			let savedCount = 0;

			for (const batch of toSizedBatches({
				items: resealed,
				...REQUEST_BATCH_LIMITS,
			})) {
				const result = await migrateVault({
					entries: batch,
					categories: [],
				});

				savedCount += result.migratedCount;
			}

			return {
				recoveredCount: savedCount,
				remainingCount: entries.length - savedCount,
			};
		},
	);
};

const useDeletePassword = () => {
	const queryClient = useQueryClient();

	return useInvalidatingMutation(
		async ({ id, isPermanent }: { id: string; isPermanent: boolean }) => {
			const revision = readCachedEntry({ queryClient, id })?.revision;

			if (isPermanent || revision === undefined) {
				await deletePasswordEntry({ id, isPermanent });

				return;
			}

			await sendOrQueue({
				queryClient,
				send: () => deletePasswordEntry({ id, isPermanent }),
				toOperation: (base) => ({
					...base,
					kind: "trash",
					entryId: id,
					baseRevision: revision,
					payload: null,
				}),
			});
		},
	);
};

const useDeleteUndecryptable = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (
			entries: Awaited<ReturnType<typeof decryptVault>>["undecryptable"],
		) => {
			for (const { id } of entries) {
				await deletePasswordEntry({ id, isPermanent: true });
			}
		},
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: VAULT_QUERY_KEY }),
	});
};

const useRestorePassword = () => useInvalidatingMutation(restorePasswordEntry);

const useCreateCategory = () =>
	useInvalidatingMutation(
		async (details: Parameters<typeof sealCategory>[0]["details"]) => {
			const id = createRecordId();

			return createCategory({
				id,
				encryptionVersion: 2,
				...(await sealCategory({ id, details })),
			});
		},
	);

const useUpdateCategory = () =>
	useInvalidatingMutation(
		async ({
			id,
			revision,
			name,
			icon,
			color,
			isAutoNamed,
			isPrivate,
		}: Parameters<typeof sealCategory>[0]["details"] & {
			id: string;
			revision: number;
		}) =>
			updateCategory({
				id,
				encryptionVersion: 2,
				payload: await sealCategory({
					id,
					details: { name, icon, color, isAutoNamed, isPrivate },
				}),
				expectedRevision: revision,
			}),
	);

const useFormatUpgrade = () => {
	const queryClient = useQueryClient();
	const generation = useVaultGeneration();
	const isUnlocked = useIsVaultUnlocked();
	const isOffline = useIsOffline();

	return useQuery({
		queryKey: ["vaultFormat", generation],
		queryFn: async () => {
			const vault = await queryClient.fetchQuery(
				vaultQueryOptions({ includeDeleted: true, generation }),
			);
			let migratedCount = 0;
			let skippedCount = 0;

			try {
				for (const batch of await buildFormatMigration(vault)) {
					const result = await migrateVault(batch);

					migratedCount += result.migratedCount;
					skippedCount += result.skippedCount;
				}
			} finally {
				if (migratedCount > 0) {
					await queryClient.invalidateQueries({
						queryKey: VAULT_QUERY_KEY,
					});
				}
			}

			if (skippedCount === 0 && hasPreviousKeys()) {
				await retirePreviousKeys(getKeyEpoch());
				forgetPreviousKeys();
				await queryClient.invalidateQueries({
					queryKey: vaultKeysQueryOptions().queryKey,
				});
			}

			return { migratedCount };
		},
		enabled: isUnlocked && !isOffline,
		staleTime: Infinity,
		retry: false,
	});
};

const useDeleteCategory = () => useInvalidatingMutation(deleteCategory);

const useAddWebsites = () =>
	useInvalidatingMutation(
		async (
			changes: {
				entry: Awaited<
					ReturnType<typeof decryptVault>
				>["passwords"][number];
				url: string;
			}[],
		) => {
			const resealed = await Promise.all(
				changes.map(({ entry, url }) => resealEntry({ ...entry, url })),
			);
			let skippedCount = 0;

			for (const batch of toSizedBatches({
				items: resealed,
				...REQUEST_BATCH_LIMITS,
			})) {
				const result = await updateEntryPayloads(batch);

				skippedCount += result.skippedCount;
			}

			if (skippedCount > 0) {
				throw new Error(
					`${skippedCount} ${skippedCount === 1 ? "entry" : "entries"} changed while saving. Review them and save again.`,
				);
			}

			return { savedCount: resealed.length };
		},
	);

export {
	useAddWebsites,
	useCreateCategory,
	useCreateMasterPassword,
	useCreatePassword,
	useDeleteCategory,
	useDeletePassword,
	useDeleteUndecryptable,
	useFormatUpgrade,
	useRecoverEntries,
	useRestorePassword,
	useUnlockVault,
	useUpdateCategory,
	useUpdatePassword,
	usePrivateCategories,
	useVault,
	useVaultKeys,
	useVaultLock,
};
