import {
	type QueryClient,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { createRecordId } from "crypto-service";
import {
	createCategory,
	deleteCategory,
	updateCategory,
	updatePasswordEntry,
} from "secure-service";

import {
	type decryptVault,
	sealCategory,
	sealEntry,
} from "../../service/vaultEntries";
import {
	NEW_FOLDER_NAME,
	readFolderNaming,
	suggestFolder,
} from "../../service/vaultHome";

const VAULT_QUERY_KEY = ["vault"];
const NEW_FOLDER_STYLE = { icon: "folder", color: "#6b7280" };

const readCachedVault = (queryClient: QueryClient) => {
	const vaults = queryClient
		.getQueriesData<Awaited<ReturnType<typeof decryptVault>>>({
			queryKey: VAULT_QUERY_KEY,
		})
		.flatMap(([, data]) => (data ? [data] : []));

	return {
		passwords: vaults.flatMap((vault) => vault.passwords),
		categories: vaults.flatMap((vault) => vault.categories),
	};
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

const fileEntry = async ({
	entry,
	categoryId,
}: {
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	categoryId: string | null;
}) =>
	updatePasswordEntry({
		...(await sealEntry({
			id: entry.id,
			entry: { ...entry, categoryId },
			lastUsedAt: entry.lastUsedAt,
			passwordChangedAt: entry.passwordChangedAt,
		})),
		expectedRevision: entry.revision,
	});

const tidyFolder = async ({
	category,
	entries,
}: {
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: { title: string; url?: string }[];
}) => {
	if (category.isAutoNamed && entries.length === 0) {
		await deleteCategory({ id: category.id });

		return true;
	}

	const { suggestion, shouldRename } = readFolderNaming({
		category,
		entries,
	});

	if (!suggestion || !shouldRename) {
		return false;
	}

	await updateCategory({
		id: category.id,
		encryptionVersion: 2,
		payload: await sealCategory({
			id: category.id,
			details: { ...suggestion, isAutoNamed: true },
		}),
		expectedRevision: category.revision,
	});

	return false;
};

const moveEntries = async ({
	queryClient,
	moves,
}: {
	queryClient: QueryClient;
	moves: { id: string; categoryId: string | null }[];
}) => {
	const vault = readCachedVault(queryClient);
	const moved = moves.map(({ id, categoryId }) => ({
		entry: findCached({ items: vault.passwords, id }),
		categoryId,
	}));

	for (const { entry, categoryId } of moved) {
		await fileEntry({ entry, categoryId });
	}

	const placement = new Map(
		moved.map(({ entry, categoryId }) => [entry.id, categoryId]),
	);
	const affectedIds = new Set(
		moved.flatMap(({ entry, categoryId }) =>
			[entry.categoryId, categoryId].filter(
				(id): id is string => id !== null,
			),
		),
	);
	const activePasswords = vault.passwords.filter(
		(entry, index, all) =>
			!entry.deletedAt &&
			all.findIndex((candidate) => candidate.id === entry.id) === index,
	);

	const deletedIds: string[] = [];

	for (const category of vault.categories.filter(
		(candidate, index, all) =>
			affectedIds.has(candidate.id) &&
			all.findIndex(({ id }) => id === candidate.id) === index,
	)) {
		const isDeleted = await tidyFolder({
			category,
			entries: activePasswords.filter(
				(entry) =>
					(placement.has(entry.id)
						? placement.get(entry.id)
						: entry.categoryId) === category.id,
			),
		});

		if (isDeleted) {
			deletedIds.push(category.id);
		}
	}

	return {
		previous: moved.map(({ entry }) => ({
			id: entry.id,
			categoryId: entry.categoryId,
		})),
		deletedIds,
	};
};

const useVaultMutation = <Variables, Result>(
	mutationFn: (variables: Variables) => Promise<Result>,
) => {
	const queryClient = useQueryClient();

	return useMutation({
		scope: { id: "updatePassword" },
		mutationFn,
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: VAULT_QUERY_KEY }),
	});
};

const useMoveEntries = () => {
	const queryClient = useQueryClient();

	return useVaultMutation(
		async (moves: { id: string; categoryId: string | null }[]) =>
			moveEntries({ queryClient, moves }),
	);
};

const useCreateFolder = () => {
	const queryClient = useQueryClient();

	return useVaultMutation(async (entryIds: string[]) => {
		const { passwords } = readCachedVault(queryClient);
		const entries = entryIds.map((id) =>
			findCached({ items: passwords, id }),
		);
		const id = createRecordId();
		const details = suggestFolder(entries) ?? {
			name: NEW_FOLDER_NAME,
			...NEW_FOLDER_STYLE,
		};

		await createCategory({
			id,
			encryptionVersion: 2,
			...(await sealCategory({
				id,
				details: { ...details, isAutoNamed: true },
			})),
		});
		await queryClient.refetchQueries({ queryKey: VAULT_QUERY_KEY });

		return {
			name: details.name,
			...(await moveEntries({
				queryClient,
				moves: entryIds.map((entryId) => ({
					id: entryId,
					categoryId: id,
				})),
			})),
		};
	});
};

const useRenameFolder = () =>
	useVaultMutation(
		async ({
			category,
			name,
			isAutoNamed,
		}: {
			category: Awaited<
				ReturnType<typeof decryptVault>
			>["categories"][number];
			name: string;
			isAutoNamed: boolean;
		}) =>
			updateCategory({
				id: category.id,
				encryptionVersion: 2,
				payload: await sealCategory({
					id: category.id,
					details: {
						name,
						icon: category.icon,
						color: category.color,
						isAutoNamed,
					},
				}),
				expectedRevision: category.revision,
			}),
	);

export { useCreateFolder, useMoveEntries, useRenameFolder };
