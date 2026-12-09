import { DndContext, DragOverlay } from "@dnd-kit/core";
import { useNavigate } from "@tanstack/react-router";
import {
	buildHomeGrid,
	type decryptVault,
	filterVaultEntries,
	secure,
	sortVaultEntries,
} from "business-logic-secure";
import { useState } from "react";

import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { useToast } from "@/components/ui";

import { UndecryptableNotice } from "../UndecryptableNotice";
import { FolderView } from "./FolderView";
import { HomeDialogs } from "./HomeDialogs";
import { HomeEntrySheet } from "./HomeEntrySheet";
import { HomeGrid } from "./HomeGrid";
import { HomeHeader } from "./HomeHeader";
import { useHomeDrag } from "./useHomeDrag";
import { VaultHomeSkeleton } from "./VaultHomeSkeleton";

const ENTRY_PREFIX = "entry:";
const FOLDER_PREFIX = "folder:";

const VaultHome: React.FC<{
	vault: ReturnType<typeof secure.vault.useVault>;
	categoryId: string | null;
	isFavoritesOnly: boolean;
	selectedId: string | null;
}> = ({ vault, categoryId, isFavoritesOnly, selectedId }) => {
	const navigate = useNavigate();
	const { addToast } = useToast();
	const moveEntries = secure.vault.useMoveEntries();
	const createFolder = secure.vault.useCreateFolder();
	const renameFolder = secure.vault.useRenameFolder();

	const [query, setQuery] = useState("");
	const [dialog, setDialog] =
		useState<React.ComponentProps<typeof HomeDialogs>["dialog"]>(null);

	const passwords = vault.data?.passwords ?? [];
	const categories = vault.data?.categories ?? [];
	const grid = buildHomeGrid({ categories, entries: passwords });
	const isFlat = !!query || isFavoritesOnly;
	const flatEntries = isFlat
		? sortVaultEntries({
				entries: filterVaultEntries({
					entries: passwords,
					query,
					categoryId: null,
					isWeakOnly: false,
					isFavoritesOnly,
				}),
				field: "title",
				order: "asc",
			})
		: null;
	const openFolder = isFlat
		? undefined
		: grid.folders.find((folder) => folder.category.id === categoryId);
	const selectedEntry =
		passwords.find((entry) => entry.id === selectedId) ?? null;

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
		categoryId: targetId,
	}: {
		id: string;
		categoryId: string | null;
	}) => {
		const entry = passwords.find((candidate) => candidate.id === id);

		if (!entry || entry.categoryId === targetId) {
			return;
		}

		const folderName = categories.find(
			(category) => category.id === targetId,
		)?.name;

		moveEntries.mutate(
			[{ id, categoryId: targetId, from: entry.categoryId }],
			{
				onSuccess: (result) =>
					showMoved({
						title: folderName
							? `Moved ${entry.title} to ${folderName}`
							: `Took ${entry.title} out of its folder`,
						...result,
					}),
				onError: showFailed,
			},
		);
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

		if (!target || !dragged || target.categoryId) {
			return;
		}

		createFolder.mutate(
			[
				{ id: targetId, from: null },
				{ id: draggedId, from: dragged.categoryId },
			],
			{
				onSuccess: ({ name, ...result }) =>
					showMoved({ title: `Made a folder: ${name}`, ...result }),
				onError: showFailed,
			},
		);
	};

	const handleDrop = ({
		activeId,
		overId,
		isArmed,
	}: {
		activeId: string;
		overId: string;
		isArmed: boolean;
	}) => {
		const draggedId = activeId.slice(ENTRY_PREFIX.length);

		if (overId.startsWith(FOLDER_PREFIX)) {
			handleMove({
				id: draggedId,
				categoryId: overId.slice(FOLDER_PREFIX.length),
			});

			return;
		}

		if (overId === "outside") {
			handleMove({ id: draggedId, categoryId: null });

			return;
		}

		if (overId.startsWith(ENTRY_PREFIX) && isArmed) {
			handleCreateFolder({
				targetId: overId.slice(ENTRY_PREFIX.length),
				draggedId,
			});
		}
	};

	const drag = useHomeDrag({ onDrop: handleDrop });

	const activeEntry = passwords.find(
		(entry) => `${ENTRY_PREFIX}${entry.id}` === drag.activeId,
	);

	const handleOpenEntry = (id: string) => {
		if (drag.wasJustDragged()) {
			return;
		}

		void navigate({
			to: "/vault",
			search: (previous) => ({ ...previous, entry: id }),
		});
	};

	const handleOpenFolder = (id: string) => {
		void navigate({
			to: "/vault",
			search: (previous) => ({ ...previous, category: id }),
		});
	};

	const handleCloseFolder = () => {
		void navigate({
			to: "/vault",
			search: (previous) => ({ ...previous, category: undefined }),
		});
	};

	const handleCloseEntry = () => {
		void navigate({
			to: "/vault",
			search: (previous) => ({ ...previous, entry: undefined }),
		});
	};

	const handleRename = ({
		name,
		isAutoNamed,
	}: {
		name: string;
		isAutoNamed: boolean;
	}) => {
		if (!openFolder) {
			return;
		}

		renameFolder.mutate(
			{ id: openFolder.category.id, name, isAutoNamed },
			{ onError: showFailed },
		);
	};

	const handleTrash = (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => {
		setDialog({ kind: "trash", entry });
	};

	const handleRenameFolder = (
		category: Awaited<
			ReturnType<typeof decryptVault>
		>["categories"][number],
	) => {
		setDialog({ kind: "rename", category });
	};

	const handleDeleteFolder = (
		category: Awaited<
			ReturnType<typeof decryptVault>
		>["categories"][number],
	) => {
		setDialog({ kind: "delete", category });
	};

	return (
		<div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
			<HomeHeader
				title={isFavoritesOnly ? "Favorites" : "All items"}
				count={vault.isPending ? null : passwords.length}
				query={query}
				onQueryChange={setQuery}
			/>

			{vault.isError && (
				<QueryErrorState
					title="Failed to load your vault"
					message={vault.error.message}
					onRetry={() => void vault.refetch()}
				/>
			)}

			{vault.isPending && <VaultHomeSkeleton />}

			{(vault.data?.undecryptable.length ?? 0) > 0 && (
				<UndecryptableNotice
					entries={vault.data?.undecryptable ?? []}
				/>
			)}

			{vault.isSuccess && (
				<DndContext
					sensors={drag.sensors}
					collisionDetection={drag.collisionDetection}
					onDragStart={drag.handleDragStart}
					onDragOver={drag.handleDragOver}
					onDragEnd={drag.handleDragEnd}
					onDragCancel={drag.handleDragCancel}
				>
					<HomeGrid
						grid={grid}
						flatEntries={flatEntries}
						categories={categories}
						armedId={drag.armedId}
						isDragDisabled={!!openFolder}
						onOpenEntry={handleOpenEntry}
						onOpenFolder={handleOpenFolder}
						onMove={handleMove}
						onTrash={handleTrash}
						onRenameFolder={handleRenameFolder}
						onDeleteFolder={handleDeleteFolder}
					/>

					{openFolder && (
						<FolderView
							key={`${openFolder.category.id}-${openFolder.category.name}`}
							category={openFolder.category}
							entries={openFolder.entries}
							categories={categories}
							isDragging={!!drag.activeId}
							onOpenEntry={handleOpenEntry}
							onMove={handleMove}
							onRename={handleRename}
							onTrash={handleTrash}
							onClose={handleCloseFolder}
						/>
					)}

					<DragOverlay dropAnimation={null}>
						{activeEntry && (
							<VaultEntryAvatar
								entry={activeEntry}
								size="lg"
								className="scale-110 shadow-pop"
							/>
						)}
					</DragOverlay>
				</DndContext>
			)}

			<HomeDialogs dialog={dialog} onClose={() => setDialog(null)} />

			<HomeEntrySheet
				entry={selectedEntry}
				categories={categories}
				onClose={handleCloseEntry}
			/>
		</div>
	);
};

export { VaultHome };
