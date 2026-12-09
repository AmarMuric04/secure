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

const buildHomeGrid = <
	Category extends { id: string; name: string; isAutoNamed: boolean },
	Entry extends {
		title: string;
		username?: string;
		url?: string;
		categoryId: string | null;
	},
>({
	categories,
	entries,
}: {
	categories: Category[];
	entries: Entry[];
}) => {
	const byTitle = ($first: Entry, $second: Entry) =>
		$first.title.localeCompare($second.title);

	return {
		folders: categories
			.map((category) => ({
				category,
				entries: entries
					.filter((entry) => entry.categoryId === category.id)
					.toSorted(byTitle),
			}))
			.filter(
				(folder) =>
					folder.entries.length > 0 || !folder.category.isAutoNamed,
			)
			.toSorted(($first, $second) =>
				$first.category.name.localeCompare($second.category.name),
			),
		looseEntries: entries
			.filter(
				(entry) =>
					!entry.categoryId ||
					!categories.some(
						(category) => category.id === entry.categoryId,
					),
			)
			.toSorted(byTitle),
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

export {
	buildHomeGrid,
	NEW_FOLDER_NAME,
	placeEntries,
	readFolderNaming,
	suggestFolder,
};
