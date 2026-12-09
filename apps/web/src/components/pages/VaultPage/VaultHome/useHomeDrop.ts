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

	const handleDrop = ({
		activeId,
		overId,
		zone,
		isArmed,
	}: {
		activeId: string;
		overId: string;
		zone: "before" | "after" | "center";
		isArmed: boolean;
	}) => {
		const active = readTileId(activeId);
		const over = readTileId(overId);

		if (!active) {
			return;
		}

		if (overId === "outside" || overId === "grid") {
			handleTakeOut(active.id);

			return;
		}

		if (!over || active.id === over.id) {
			return;
		}

		if (zone !== "center") {
			handlePlace({ active, targetId: over.id, side: zone });

			return;
		}

		if (active.kind === "folder") {
			return;
		}

		if (over.kind === "folder") {
			handleMove({ id: active.id, categoryId: over.id });

			return;
		}

		if (isArmed) {
			handleCreateFolder({ targetId: over.id, draggedId: active.id });
		}
	};

	return { handleMove, handleDrop, showFailed };
};

export { useHomeDrop };
