const PRIVATE_OPEN_MS = 5 * 60_000;

const listPrivateCategoryIds = (
	categories: { id: string; isPrivate: boolean }[],
) =>
	new Set(
		categories
			.filter((category) => category.isPrivate)
			.map((category) => category.id),
	);

const isHiddenEntry = ({
	entry,
	privateIds,
}: {
	entry: { categoryId: string | null };
	privateIds: Set<string>;
}) => entry.categoryId !== null && privateIds.has(entry.categoryId);

const hidePrivateEntries = <
	Vault extends {
		categories: { id: string; isPrivate: boolean }[];
		passwords: { categoryId: string | null }[];
	},
>(
	vault: Vault,
) => {
	const privateIds = listPrivateCategoryIds(vault.categories);

	if (privateIds.size === 0) {
		return vault;
	}

	return {
		...vault,
		passwords: vault.passwords.filter(
			(entry) => !isHiddenEntry({ entry, privateIds }),
		),
	};
};

const listHiddenEntries = <
	Entry extends { id: string; categoryId: string | null },
>({
	passwords,
	categories,
}: {
	passwords: Entry[];
	categories: { id: string; isPrivate: boolean }[];
}) => {
	const privateIds = listPrivateCategoryIds(categories);

	return passwords.filter((entry) => isHiddenEntry({ entry, privateIds }));
};

export { hidePrivateEntries, listHiddenEntries, PRIVATE_OPEN_MS };
