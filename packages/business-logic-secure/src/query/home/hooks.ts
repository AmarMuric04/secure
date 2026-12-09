import {
	type QueryClient,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { createRecordId } from "crypto-service";
import {
	createCategory,
	deleteCategory,
	moveEntries as moveEntriesRequest,
	saveHomeLayout,
	updateCategory,
} from "secure-service";

import { REQUEST_BATCH_LIMITS, toSizedBatches } from "../../service/batches";
import { type decryptVault, sealCategory } from "../../service/vaultEntries";
import { resealEntry } from "../../service/vaultFormat";
import {
	NEW_FOLDER_NAME,
	placeEntries,
	readFolderNaming,
	ROOT_CONTAINER,
	suggestFolder,
} from "../../service/vaultHome";

const VAULT_QUERY_KEY = ["vault"];
const NEW_FOLDER_STYLE = { icon: "folder", color: "#6b7280" };

const readCachedVault = (queryClient: QueryClient) => {
	const vaults = queryClient
		.getQueriesData<Awaited<ReturnType<typeof decryptVault>>>({
			queryKey: VAULT_QUERY_KEY,
		})
		.flatMap(([, data]) => (data && "passwords" in data ? [data] : []));

	return {
		passwords: vaults.flatMap((vault) => vault.passwords),
		categories: vaults.flatMap((vault) => vault.categories),
	};
};

const patchCachedVault = ({
	queryClient,
	patch,
}: {
	queryClient: QueryClient;
	patch: (
		vault: Awaited<ReturnType<typeof decryptVault>>,
	) => Awaited<ReturnType<typeof decryptVault>>;
}) => {
	queryClient.setQueriesData<Awaited<ReturnType<typeof decryptVault>>>(
		{ queryKey: VAULT_QUERY_KEY },
		(vault) => (vault && "passwords" in vault ? patch(vault) : vault),
	);
};

const patchCachedCategory = ({
	queryClient,
	id,
	changes,
}: {
	queryClient: QueryClient;
	id: string;
	changes: Partial<
		Awaited<ReturnType<typeof decryptVault>>["categories"][number]
	>;
}) => {
	patchCachedVault({
		queryClient,
		patch: (vault) => ({
			...vault,
			categories: vault.categories.map((category) =>
				category.id === id ? { ...category, ...changes } : category,
			),
		}),
	});
};

const patchCachedLayout = ({
	queryClient,
	containerId,
	ids,
}: {
	queryClient: QueryClient;
	containerId: string;
	ids: string[];
}) => {
	patchCachedVault({
		queryClient,
		patch: (vault) => ({
			...vault,
			layout: { ...vault.layout, [containerId]: ids },
		}),
	});
};

const findCached = <Item extends { id: string }>({
	items,
	id,
}: {
	items: Item[];
	id: string;
}) => {
	const item = items.find((candidate) => candidate.id === id);

	if (!item) {
		throw new Error("That item changed. Try again.");
	}

	return item;
};

const fileEntries = async ({
	queryClient,
	moves,
}: {
	queryClient: QueryClient;
	moves: { id: string; categoryId: string | null }[];
}) => {
	const { passwords } = readCachedVault(queryClient);
	const changes = await Promise.all(
		moves.map(async ({ id, categoryId }) => ({
			...(await resealEntry({
				...findCached({ items: passwords, id }),
				categoryId,
			})),
			categoryId,
		})),
	);
	const stored = new Map<string, { revision: number; updatedAt: string }>();
	let skippedCount = 0;

	for (const batch of toSizedBatches({
		items: changes,
		...REQUEST_BATCH_LIMITS,
	})) {
		const result = await moveEntriesRequest(batch);

		skippedCount += result.skippedCount;

		for (const { id, ...saved } of result.entries) {
			stored.set(id, saved);
		}
	}

	if (skippedCount > 0) {
		throw new Error(
			`${skippedCount} ${skippedCount === 1 ? "entry" : "entries"} changed while moving. Try again.`,
		);
	}

	patchCachedVault({
		queryClient,
		patch: (vault) => ({
			...vault,
			passwords: vault.passwords.map((candidate) => ({
				...candidate,
				...stored.get(candidate.id),
			})),
		}),
	});
};

const tidyFolder = async ({
	queryClient,
	id,
}: {
	queryClient: QueryClient;
	id: string;
}) => {
	const vault = readCachedVault(queryClient);
	const category = vault.categories.find((candidate) => candidate.id === id);

	if (!category) {
		return false;
	}

	const entries = vault.passwords.filter(
		(entry, index, all) =>
			!entry.deletedAt &&
			entry.categoryId === id &&
			all.findIndex((candidate) => candidate.id === entry.id) === index,
	);

	if (category.isAutoNamed && entries.length === 0) {
		await deleteCategory({ id });
		patchCachedVault({
			queryClient,
			patch: (cached) => ({
				...cached,
				categories: cached.categories.filter(
					(candidate) => candidate.id !== id,
				),
			}),
		});

		return true;
	}

	const { suggestion, shouldRename } = readFolderNaming({
		category,
		entries,
	});

	if (!suggestion || !shouldRename) {
		return false;
	}

	const updated = await updateCategory({
		id,
		encryptionVersion: 2,
		payload: await sealCategory({
			id,
			details: {
				...suggestion,
				isAutoNamed: true,
				isPrivate: category.isPrivate,
			},
		}),
		expectedRevision: category.revision,
	});

	patchCachedCategory({
		queryClient,
		id,
		changes: { ...suggestion, revision: updated.category.revision },
	});

	return false;
};

const placeCachedEntries = ({
	queryClient,
	moves,
}: {
	queryClient: QueryClient;
	moves: { id: string; categoryId: string | null }[];
}) => {
	patchCachedVault({
		queryClient,
		patch: (vault) => ({
			...vault,
			passwords: placeEntries({ entries: vault.passwords, moves }),
		}),
	});
};

const moveEntries = async ({
	queryClient,
	moves,
}: {
	queryClient: QueryClient;
	moves: { id: string; categoryId: string | null; from: string | null }[];
}) => {
	await fileEntries({ queryClient, moves });

	const affectedIds = new Set(
		moves.flatMap(({ categoryId, from }) =>
			[from, categoryId].filter((id): id is string => id !== null),
		),
	);
	const deletedIds: string[] = [];

	for (const id of affectedIds) {
		if (await tidyFolder({ queryClient, id })) {
			deletedIds.push(id);
		}
	}

	return {
		previous: moves.map(({ id, categoryId, from }) => ({
			id,
			categoryId: from,
			from: categoryId,
		})),
		deletedIds,
	};
};

const useVaultMutation = <Variables, Result>({
	mutationFn,
	onMutate,
}: {
	mutationFn: (variables: Variables) => Promise<Result>;
	onMutate: (variables: Variables) => void;
}) => {
	const queryClient = useQueryClient();

	const handleMutate = async (variables: Variables) => {
		await queryClient.cancelQueries({ queryKey: VAULT_QUERY_KEY });
		onMutate(variables);
	};

	const handleError = () =>
		queryClient.invalidateQueries({ queryKey: VAULT_QUERY_KEY });

	return useMutation({
		scope: { id: "updatePassword" },
		mutationFn,
		onMutate: handleMutate,
		onError: handleError,
	});
};

const useMoveEntries = () => {
	const queryClient = useQueryClient();

	return useVaultMutation({
		mutationFn: async (
			moves: {
				id: string;
				categoryId: string | null;
				from: string | null;
			}[],
		) => moveEntries({ queryClient, moves }),
		onMutate: (moves) => placeCachedEntries({ queryClient, moves }),
	});
};

const toNewCategory = ({
	details,
	isAutoNamed,
}: {
	details: { name: string; icon: string; color: string };
	isAutoNamed: boolean;
}): Awaited<ReturnType<typeof decryptVault>>["categories"][number] => {
	const now = new Date().toISOString();

	return {
		id: createRecordId(),
		revision: 0,
		encryptionVersion: 2,
		keyEpoch: 0,
		order: 0,
		isDefault: false,
		isLocked: false,
		createdAt: now,
		updatedAt: now,
		...details,
		isAutoNamed,
		isPrivate: false,
	};
};

const saveNewCategory = async ({
	queryClient,
	folder,
}: {
	queryClient: QueryClient;
	folder: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
}) => {
	const { category } = await createCategory({
		id: folder.id,
		encryptionVersion: 2,
		...(await sealCategory({
			id: folder.id,
			details: {
				name: folder.name,
				icon: folder.icon,
				color: folder.color,
				isAutoNamed: folder.isAutoNamed,
				isPrivate: folder.isPrivate,
			},
		})),
	});

	patchCachedCategory({
		queryClient,
		id: folder.id,
		changes: {
			revision: category.revision,
			keyEpoch: category.keyEpoch,
			order: category.order,
		},
	});
};

const addCachedCategories = ({
	queryClient,
	folders,
}: {
	queryClient: QueryClient;
	folders: Awaited<ReturnType<typeof decryptVault>>["categories"];
}) => {
	patchCachedVault({
		queryClient,
		patch: (vault) => ({
			...vault,
			categories: [...vault.categories, ...folders],
		}),
	});
};

const useCreateFolder = () => {
	const queryClient = useQueryClient();

	const mutation = useVaultMutation({
		mutationFn: async ({
			folder,
			moves,
			rootIds,
		}: {
			folder: Awaited<
				ReturnType<typeof decryptVault>
			>["categories"][number];
			moves: { id: string; from: string | null }[];
			rootIds: string[];
		}) => {
			await saveNewCategory({ queryClient, folder });

			const result = await moveEntries({
				queryClient,
				moves: moves.map(({ id, from }) => ({
					id,
					categoryId: folder.id,
					from,
				})),
			});

			await saveHomeLayout({ containerId: ROOT_CONTAINER, ids: rootIds });

			return { name: folder.name, ...result };
		},
		onMutate: ({ folder, moves, rootIds }) => {
			addCachedCategories({ queryClient, folders: [folder] });
			placeCachedEntries({
				queryClient,
				moves: moves.map(({ id }) => ({ id, categoryId: folder.id })),
			});
			patchCachedLayout({
				queryClient,
				containerId: ROOT_CONTAINER,
				ids: rootIds,
			});
		},
	});

	const mutate = (
		$folder: {
			moves: { id: string; from: string | null }[];
			rootIds: string[];
			replaceId: string;
		},
		$options?: Parameters<typeof mutation.mutate>[1],
	) => {
		const { passwords } = readCachedVault(queryClient);
		const details = suggestFolder(
			$folder.moves.map(({ id }) => findCached({ items: passwords, id })),
		) ?? { name: NEW_FOLDER_NAME, ...NEW_FOLDER_STYLE };
		const folder = toNewCategory({ details, isAutoNamed: true });

		mutation.mutate(
			{
				folder,
				moves: $folder.moves,
				rootIds: $folder.rootIds.map((tileId) =>
					tileId === $folder.replaceId ? folder.id : tileId,
				),
			},
			$options,
		);
	};

	return { ...mutation, mutate };
};

const useArrangeHome = () => {
	const queryClient = useQueryClient();

	return useVaultMutation({
		mutationFn: saveHomeLayout,
		onMutate: (layout: { containerId: string; ids: string[] }) =>
			patchCachedLayout({ queryClient, ...layout }),
	});
};

const useRenameFolder = () => {
	const queryClient = useQueryClient();

	return useVaultMutation({
		mutationFn: async ({
			id,
			name,
			isAutoNamed,
		}: {
			id: string;
			name: string;
			isAutoNamed: boolean;
		}) => {
			const category = findCached({
				items: readCachedVault(queryClient).categories,
				id,
			});
			const updated = await updateCategory({
				id,
				encryptionVersion: 2,
				payload: await sealCategory({
					id,
					details: {
						name,
						icon: category.icon,
						color: category.color,
						isAutoNamed,
						isPrivate: category.isPrivate,
					},
				}),
				expectedRevision: category.revision,
			});

			patchCachedCategory({
				queryClient,
				id,
				changes: { revision: updated.category.revision },
			});
		},
		onMutate: ({ id, name, isAutoNamed }) =>
			patchCachedCategory({
				queryClient,
				id,
				changes: { name, isAutoNamed },
			}),
	});
};

const useFileSuggestions = () => {
	const queryClient = useQueryClient();

	const mutation = useVaultMutation({
		mutationFn: async ({
			folders,
			moves,
		}: {
			folders: Awaited<ReturnType<typeof decryptVault>>["categories"];
			moves: { id: string; categoryId: string; from: string | null }[];
		}) => {
			for (const folder of folders) {
				await saveNewCategory({ queryClient, folder });
			}

			await moveEntries({ queryClient, moves });

			return { filedCount: moves.length, createdCount: folders.length };
		},
		onMutate: ({ folders, moves }) => {
			addCachedCategories({ queryClient, folders });
			placeCachedEntries({ queryClient, moves });
		},
	});

	const mutate = (
		$groups: {
			existingId: string | null;
			name: string;
			icon: string;
			color: string;
			entryIds: string[];
		}[],
		$options?: Parameters<typeof mutation.mutate>[1],
	) => {
		const { passwords } = readCachedVault(queryClient);
		const targets = $groups.map(({ existingId, entryIds, ...details }) => {
			if (existingId) {
				return { categoryId: existingId, folder: null, entryIds };
			}

			const folder = toNewCategory({ details, isAutoNamed: false });

			return { categoryId: folder.id, folder, entryIds };
		});

		mutation.mutate(
			{
				folders: targets.flatMap(({ folder }) =>
					folder ? [folder] : [],
				),
				moves: targets.flatMap(({ categoryId, entryIds }) =>
					entryIds.map((id) => ({
						id,
						categoryId,
						from: findCached({ items: passwords, id }).categoryId,
					})),
				),
			},
			$options,
		);
	};

	return { ...mutation, mutate };
};

export {
	useArrangeHome,
	useCreateFolder,
	useFileSuggestions,
	useMoveEntries,
	useRenameFolder,
};
