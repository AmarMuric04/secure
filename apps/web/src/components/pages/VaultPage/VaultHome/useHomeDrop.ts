import {
	type buildHomeGrid,
	type decryptVault,
	placeTile,
	ROOT_CONTAINER,
	secure,
} from "business-logic-secure";

import { useToast } from "@/components/ui";

const readTileId = (dropId: string) => {
	const [kind, id] = dropId.split(":");

	if ((kind !== "entry" && kind !== "folder") || !id) {
		return null;
	}

	return {
		kind: kind === "entry" ? ("entry" as const) : ("folder" as const),
		id,
	};
};

const useHomeDrop = ({
	passwords,
	categories,
	grid,
	openFolder,
}: {
	passwords: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	grid: ReturnType<
		typeof buildHomeGrid<
			Awaited<ReturnType<typeof decryptVault>>["categories"][number],
			Awaited<ReturnType<typeof decryptVault>>["passwords"][number]
		>
	>;
	openFolder: (typeof grid)["folders"][number] | undefined;
}) => {
	const { addToast } = useToast();
	const moveEntries = secure.vault.useMoveEntries();
	const createFolder = secure.vault.useCreateFolder();
	const arrangeHome = secure.vault.useArrangeHome();

	const showMoved = ({
		title,
		previous,
		deletedIds,
	}: {
		title: string;
		previous: {
			id: string;
			categoryId: string | null;
			from: string | null;
		}[];
		deletedIds: string[];
	}) => {
		const canUndo = previous.every(
			(move) => !move.categoryId || !deletedIds.includes(move.categoryId),
		);

		addToast({
			type: "success",
			title,
			action: canUndo
				? { label: "Undo", onClick: () => moveEntries.mutate(previous) }
				: undefined,
		});
	};

	const showFailed = (error: Error) => {
		addToast({ type: "error", title: "Not moved", message: error.message });
	};

	const handleMove = ({
		id,
		categoryId,
	}: {
		id: string;
		categoryId: string | null;
	}) => {
		const entry = passwords.find((candidate) => candidate.id === id);

		if (!entry || entry.categoryId === categoryId) {
			return;
		}

		const folderName = categories.find(
			(category) => category.id === categoryId,
		)?.name;

		moveEntries.mutate([{ id, categoryId, from: entry.categoryId }], {
			onSuccess: (result) =>
				showMoved({
					title: folderName
						? `Moved ${entry.title} to ${folderName}`
						: `Took ${entry.title} out of its folder`,
					...result,
				}),
			onError: showFailed,
		});
	};

	const handleCreateFolder = ({
		targetId,
		draggedId,
	}: {
		targetId: string;
		draggedId: string;
	}) => {
		const target = passwords.find((entry) => entry.id === targetId);
		const dragged = passwords.find((entry) => entry.id === draggedId);
		const isTargetLoose = grid.tiles.some(({ id }) => id === targetId);

		if (!target || !dragged || !isTargetLoose) {
			return;
		}

		createFolder.mutate(
			{
				moves: [
					{ id: targetId, from: target.categoryId },
					{ id: draggedId, from: dragged.categoryId },
				],
				rootIds: grid.tiles
					.map(({ id }) => id)
					.filter((id) => id !== draggedId),
				replaceId: targetId,
			},
			{
				onSuccess: ({ name, ...result }) =>
					showMoved({ title: `Made a folder: ${name}`, ...result }),
				onError: showFailed,
			},
		);
	};

	const handleTakeOut = (id: string) => {
		const entry = passwords.find((candidate) => candidate.id === id);
		const isInFolder = categories.some(
			(category) => category.id === entry?.categoryId,
		);

		if (isInFolder) {
			handleMove({ id, categoryId: null });
		}
	};

	const handlePlace = ({
		active,
		targetId,
		side,
	}: {
		active: { kind: "entry" | "folder"; id: string };
		targetId: string;
		side: "before" | "after";
	}) => {
		const isInOpenFolder = !!openFolder?.entries.some(
			({ id }) => id === targetId,
		);

		if (isInOpenFolder && active.kind === "folder") {
			return;
		}

		const containerId =
			isInOpenFolder && openFolder
				? openFolder.category.id
				: ROOT_CONTAINER;
		const ids =
			isInOpenFolder && openFolder
				? openFolder.entries.map(({ id }) => id)
				: grid.tiles.map(({ id }) => id);

		if (active.kind === "entry" && isInOpenFolder) {
			handleMove({ id: active.id, categoryId: containerId });
		}

		if (active.kind === "entry" && !isInOpenFolder) {
			handleTakeOut(active.id);
		}

		arrangeHome.mutate(
			{
				containerId,
				ids: placeTile({ ids, id: active.id, targetId, side }),
			},
			{ onError: showFailed },
		);
	};

	const handleDropOnTile = ({
		active,
		over,
		isArmed,
	}: {
		active: { kind: "entry" | "folder"; id: string };
		over: { kind: "entry" | "folder"; id: string };
		isArmed: boolean;
	}) => {
		if (active.kind === "folder" || active.id === over.id) {
			return false;
		}

		if (over.kind === "folder") {
			handleMove({ id: active.id, categoryId: over.id });

			return true;
		}

		if (!isArmed) {
			return false;
		}

		handleCreateFolder({ targetId: over.id, draggedId: active.id });

		return true;
	};

	const handleDrop = ({
		activeId,
		over,
		placement,
		isArmed,
	}: {
		activeId: string;
		over: { id: string; zone: "before" | "after" | "center" } | null;
		placement: { id: string; side: "before" | "after" } | null;
		isArmed: boolean;
	}) => {
		const active = readTileId(activeId);
		const overTile = over ? readTileId(over.id) : null;
		const target = placement ? readTileId(placement.id) : null;

		if (!active) {
			return false;
		}

		if (over?.id === "outside") {
			handleTakeOut(active.id);

			return false;
		}

		if (
			overTile &&
			over?.zone === "center" &&
			handleDropOnTile({ active, over: overTile, isArmed })
		) {
			return false;
		}

		if (target && placement) {
			handlePlace({ active, targetId: target.id, side: placement.side });

			return true;
		}

		if (over?.id === "grid") {
			handleTakeOut(active.id);
		}

		return false;
	};

	return { handleMove, handleDrop, showFailed };
};

export { useHomeDrop };
