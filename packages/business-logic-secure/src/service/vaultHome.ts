import { toWebsiteLink } from "./passwordForm";
import { SITE_KINDS } from "./siteKinds";
import { suggestWebsite } from "./websiteSuggestions";

const NEW_FOLDER_NAME = "New folder";

const matchesDomain = ({
	hostname,
	domain,
}: {
	hostname: string;
	domain: string;
}) => hostname === domain || hostname.endsWith(`.${domain}`);

const readEntryHostname = (entry: { title: string; url?: string }) => {
	const website = toWebsiteLink(entry.url);

	if (website) {
		return website.hostname.toLowerCase();
	}

	const suggestion = suggestWebsite(entry.title);

	return suggestion && !suggestion.isGuess ? suggestion.domain : null;
};

const findKindByHostname = (hostname: string) =>
	SITE_KINDS.flatMap((kind) =>
		kind.domains
			.filter((domain) => matchesDomain({ hostname, domain }))
			.map((domain) => ({ kind, length: domain.length })),
	).toSorted(($first, $second) => $second.length - $first.length)[0]?.kind;

const findKindByTitle = (title: string) => {
	const words = new Set(title.toLowerCase().split(/[^a-z\d]+/));

	return SITE_KINDS.find((kind) =>
		kind.keywords.some((keyword) => words.has(keyword)),
	);
};

const readEntryKind = (entry: { title: string; url?: string }) => {
	const hostname = readEntryHostname(entry);

	return (
		(hostname ? findKindByHostname(hostname) : undefined) ??
		findKindByTitle(entry.title)
	);
};

const suggestFolder = (entries: { title: string; url?: string }[]) => {
	const counts = new Map<(typeof SITE_KINDS)[number], number>();

	for (const entry of entries) {
		const kind = readEntryKind(entry);

		if (kind) {
			counts.set(kind, (counts.get(kind) ?? 0) + 1);
		}
	}

	const [top, runnerUp] = [...counts].toSorted(
		($first, $second) => $second[1] - $first[1],
	);

	if (!top || top[1] * 2 < entries.length || runnerUp?.[1] === top[1]) {
		return null;
	}

	const [kind] = top;

	return { name: kind.name, icon: kind.icon, color: kind.color };
};

const readFolderNaming = ({
	category,
	entries,
}: {
	category: { name: string; isAutoNamed: boolean };
	entries: { title: string; url?: string }[];
}) => {
	const suggestion = entries.length > 0 ? suggestFolder(entries) : null;
	const isDifferent = !!suggestion && suggestion.name !== category.name;

	return {
		suggestion,
		shouldRename: category.isAutoNamed && isDifferent,
		shouldRecommend: !category.isAutoNamed && isDifferent,
	};
};

const ROOT_CONTAINER = "root";

const arrangeByLayout = <Item extends { id: string }>({
	items,
	ids,
}: {
	items: Item[];
	ids: string[] | undefined;
}) => {
	const positions = new Map((ids ?? []).map((id, index) => [id, index]));

	return items.toSorted(
		($first, $second) =>
			(positions.get($first.id) ?? positions.size) -
			(positions.get($second.id) ?? positions.size),
	);
};

const buildHomeGrid = <
	Category extends { id: string; name: string; isAutoNamed: boolean },
	Entry extends {
		id: string;
		title: string;
		username?: string;
		url?: string;
		categoryId: string | null;
	},
>({
	categories,
	entries,
	layout,
}: {
	categories: Category[];
	entries: Entry[];
	layout: Record<string, string[]>;
}) => {
	const byTitle = ($first: Entry, $second: Entry) =>
		$first.title.localeCompare($second.title);

	const folders = categories
		.map((category) => ({
			category,
			entries: arrangeByLayout({
				items: entries
					.filter((entry) => entry.categoryId === category.id)
					.toSorted(byTitle),
				ids: layout[category.id],
			}),
		}))
		.filter(
			(folder) =>
				folder.entries.length > 0 || !folder.category.isAutoNamed,
		)
		.toSorted(($first, $second) =>
			$first.category.name.localeCompare($second.category.name),
		);
	const looseEntries = entries
		.filter(
			(entry) =>
				!entry.categoryId ||
				!categories.some(
					(category) => category.id === entry.categoryId,
				),
		)
		.toSorted(byTitle);

	return {
		folders,
		tiles: arrangeByLayout({
			items: [
				...folders.map((folder) => ({
					kind: "folder" as const,
					id: folder.category.id,
					folder,
				})),
				...looseEntries.map((entry) => ({
					kind: "entry" as const,
					id: entry.id,
					entry,
				})),
			],
			ids: layout[ROOT_CONTAINER],
		}),
	};
};

const narrowHomeGrid = <
	Category extends { id: string; name: string; isAutoNamed: boolean },
	Entry extends {
		id: string;
		title: string;
		username?: string;
		url?: string;
		categoryId: string | null;
	},
>({
	grid,
	query,
	matchingIds,
}: {
	grid: ReturnType<typeof buildHomeGrid<Category, Entry>>;
	query: string;
	matchingIds: Set<string>;
}) => {
	const needle = query.trim().toLowerCase();
	const folders = grid.folders.flatMap((folder) => {
		if (folder.category.name.toLowerCase().includes(needle)) {
			return [folder];
		}

		const entries = folder.entries.filter(({ id }) => matchingIds.has(id));

		return entries.length > 0 ? [{ ...folder, entries }] : [];
	});
	const keptFolders = new Map(
		folders.map((folder) => [folder.category.id, folder]),
	);

	return {
		folders,
		tiles: grid.tiles.flatMap<(typeof grid.tiles)[number]>((tile) => {
			if (tile.kind === "entry") {
				return matchingIds.has(tile.id) ? [tile] : [];
			}

			const folder = keptFolders.get(tile.id);

			return folder ? [{ ...tile, folder }] : [];
		}),
	};
};

const placeTile = ({
	ids,
	id,
	targetId,
	side,
}: {
	ids: string[];
	id: string;
	targetId: string;
	side: "before" | "after";
}) => {
	const rest = ids.filter((candidate) => candidate !== id);
	const index = rest.indexOf(targetId);

	if (index === -1) {
		return [...rest, id];
	}

	return rest.toSpliced(side === "before" ? index : index + 1, 0, id);
};

const placeEntries = <Entry extends { id: string; categoryId: string | null }>({
	entries,
	moves,
}: {
	entries: Entry[];
	moves: { id: string; categoryId: string | null }[];
}) => {
	const placement = new Map(
		moves.map(({ id, categoryId }) => [id, categoryId]),
	);

	return entries.map((entry) => {
		const categoryId = placement.get(entry.id);

		return categoryId === undefined ? entry : { ...entry, categoryId };
	});
};

export {
	buildHomeGrid,
	narrowHomeGrid,
	NEW_FOLDER_NAME,
	placeEntries,
	placeTile,
	ROOT_CONTAINER,
	readFolderNaming,
	suggestFolder,
};
