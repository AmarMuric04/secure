import { readEntryKind } from "./vaultHome";

const toCategoryKey = (name: string) => name.trim().toLowerCase();

const suggestCategories = <
	Entry extends {
		id: string;
		title: string;
		url?: string;
		categoryId: string | null;
		deletedAt: string | null;
	},
>({
	entries,
	categories,
}: {
	entries: Entry[];
	categories: { id: string; name: string }[];
}) => {
	const knownIds = new Set(categories.map(({ id }) => id));
	const groups = new Map<
		string,
		{ name: string; icon: string; color: string; entries: Entry[] }
	>();
	const unmatched: Entry[] = [];

	for (const entry of entries) {
		if (
			entry.deletedAt ||
			(entry.categoryId && knownIds.has(entry.categoryId))
		) {
			continue;
		}

		const kind = readEntryKind(entry);

		if (!kind) {
			unmatched.push(entry);

			continue;
		}

		const group = groups.get(kind.name) ?? {
			name: kind.name,
			icon: kind.icon,
			color: kind.color,
			entries: [],
		};

		group.entries.push(entry);
		groups.set(kind.name, group);
	}

	return {
		groups: [...groups.values()]
			.map((group) => ({
				...group,
				existingId:
					categories.find(
						(category) =>
							toCategoryKey(category.name) ===
							toCategoryKey(group.name),
					)?.id ?? null,
				entries: group.entries.toSorted(($first, $second) =>
					$first.title.localeCompare($second.title),
				),
			}))
			.toSorted(
				($first, $second) =>
					$second.entries.length - $first.entries.length ||
					$first.name.localeCompare($second.name),
			),
		unmatched,
	};
};

export { suggestCategories };
