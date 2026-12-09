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
	Category extends {
		id: string;
		name: string;
		isAutoNamed: boolean;
		isPrivate: boolean;
	},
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
				folder.entries.length > 0 ||
				!folder.category.isAutoNamed ||
				folder.category.isPrivate,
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
	Category extends {
		id: string;
		name: string;
		isAutoNamed: boolean;
		isPrivate: boolean;
	},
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
	const folders = grid.folders.map((folder) => {
		const isNameMatch = folder.category.name.toLowerCase().includes(needle);
		const matches = folder.entries.filter(({ id }) => matchingIds.has(id));

		return {
			folder:
				isNameMatch || matches.length === 0
					? folder
					: { ...folder, entries: matches },
			isMatch: isNameMatch || matches.length > 0,
		};
	});
	const shownFolders = new Map(
		folders.map(({ folder }) => [folder.category.id, folder]),
	);
	const folderTiles = grid.tiles.flatMap<(typeof grid.tiles)[number]>(
		(tile) => {
			const folder = shownFolders.get(tile.id);

			return tile.kind === "folder" && folder
				? [{ ...tile, folder }]
				: [];
		},
	);
	const dimmedIds = new Set(
		folders
			.filter(({ isMatch }) => !isMatch)
			.map(({ folder }) => folder.category.id),
	);

	return {
		folders: folders.map(({ folder }) => folder),
		tiles: [
			...grid.tiles.filter(
				(tile) => tile.kind === "entry" && matchingIds.has(tile.id),
			),
			...folderTiles.filter(({ id }) => !dimmedIds.has(id)),
			...folderTiles.filter(({ id }) => dimmedIds.has(id)),
		],
		dimmedIds,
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

const previewHomeGrid = <
	Category extends {
		id: string;
		name: string;
		isAutoNamed: boolean;
		isPrivate: boolean;
	},
	Entry extends {
		id: string;
		title: string;
		username?: string;
		url?: string;
		categoryId: string | null;
	},
>({
	grid,
	entries,
	activeId,
	placement,
}: {
	grid: ReturnType<typeof buildHomeGrid<Category, Entry>>;
	entries: Entry[];
	activeId: string | null;
	placement: { targetId: string; side: "before" | "after" } | null;
}) => {
	if (!activeId || !placement) {
		return grid;
	}

	const reorder = <Item extends { id: string }>(items: Item[]) =>
		arrangeByLayout({
			items,
			ids: placeTile({
				ids: items.map(({ id }) => id),
				id: activeId,
				...placement,
			}),
		});
	const folders = grid.folders.map((folder) =>
		folder.entries.some(({ id }) => id === placement.targetId)
			? { ...folder, entries: reorder(folder.entries) }
			: folder,
	);

	if (!grid.tiles.some(({ id }) => id === placement.targetId)) {
		return { ...grid, folders };
	}

	const active = entries.find(({ id }) => id === activeId);
	const isOnGrid = grid.tiles.some(({ id }) => id === activeId);

	return {
		folders,
		tiles: reorder(
			isOnGrid || !active
				? grid.tiles
				: [
						...grid.tiles,
						{ kind: "entry" as const, id: activeId, entry: active },
					],
		),
	};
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

const FOLDER_PAGE_SIZE = 9;

const toFolderPages = <Item>(items: Item[]) =>
	[
		...Array.from({
			length: Math.max(1, Math.ceil(items.length / FOLDER_PAGE_SIZE)),
		}).keys(),
	].map((index) =>
		items.slice(index * FOLDER_PAGE_SIZE, (index + 1) * FOLDER_PAGE_SIZE),
	);

export {
	buildHomeGrid,
	narrowHomeGrid,
	NEW_FOLDER_NAME,
	placeEntries,
	placeTile,
	previewHomeGrid,
	ROOT_CONTAINER,
	readEntryKind,
	readFolderNaming,
	suggestFolder,
	toFolderPages,
};
