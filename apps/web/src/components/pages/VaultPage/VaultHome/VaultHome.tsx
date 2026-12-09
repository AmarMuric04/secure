import { DndContext, DragOverlay, MeasuringStrategy } from "@dnd-kit/core";
import { useNavigate } from "@tanstack/react-router";
import {
	buildHomeGrid,
	narrowHomeGrid,
	type decryptVault,
	filterVaultEntries,
	secure,
	sortVaultEntries,
} from "business-logic-secure";
import { useState } from "react";

import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";

import { UndecryptableNotice } from "../UndecryptableNotice";
import { FolderView } from "./FolderView";
import { HomeDialogs } from "./HomeDialogs";
import { HomeEntrySheet } from "./HomeEntrySheet";
import { HomeGrid } from "./HomeGrid";
import { HomeHeader } from "./HomeHeader";
import { useHomeDrag } from "./useHomeDrag";
import { useHomeDrop } from "./useHomeDrop";
import { VaultHomeSkeleton } from "./VaultHomeSkeleton";

const ENTRY_PREFIX = "entry:";
const FOLDER_PREFIX = "folder:";
const MEASURING = { droppable: { strategy: MeasuringStrategy.Always } };

const VaultHome: React.FC<{
	vault: ReturnType<typeof secure.vault.useVault>;
	categoryId: string | null;
	isFavoritesOnly: boolean;
	selectedId: string | null;
}> = ({ vault, categoryId, isFavoritesOnly, selectedId }) => {
	const navigate = useNavigate();
	const renameFolder = secure.vault.useRenameFolder();

	const [query, setQuery] = useState("");
	const [dialog, setDialog] =
		useState<React.ComponentProps<typeof HomeDialogs>["dialog"]>(null);

	const passwords = vault.data?.passwords ?? [];
	const categories = vault.data?.categories ?? [];
	const grid = buildHomeGrid({
		categories,
		entries: passwords,
		layout: vault.data?.layout ?? {},
	});
	const matches = filterVaultEntries({
		entries: passwords,
		query,
		categoryId: null,
		isWeakOnly: false,
		isFavoritesOnly,
	});
	const narrowed = query
		? narrowHomeGrid({
				grid,
				query,
				matchingIds: new Set(matches.map(({ id }) => id)),
			})
		: null;
	const shownGrid = narrowed ?? grid;
	const flatEntries = isFavoritesOnly
		? sortVaultEntries({ entries: matches, field: "title", order: "asc" })
		: null;
	const findOpenFolder = (folders: typeof grid.folders) =>
		isFavoritesOnly
			? undefined
			: folders.find((folder) => folder.category.id === categoryId);
	const openFolder = findOpenFolder(shownGrid.folders);
	const selectedEntry =
		passwords.find((entry) => entry.id === selectedId) ?? null;

	const drop = useHomeDrop({
		passwords,
		categories,
		grid,
		openFolder: findOpenFolder(grid.folders),
	});

	const drag = useHomeDrag({
		onDrop: drop.handleDrop,
		onLeaveFolder: () => handleCloseFolder(),
		isPlacementOff: !!query,
	});

	const activeEntry = passwords.find(
		(entry) => `${ENTRY_PREFIX}${entry.id}` === drag.activeId,
	);
	const activeFolder = grid.folders.find(
		(folder) => `${FOLDER_PREFIX}${folder.category.id}` === drag.activeId,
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
		if (drag.wasJustDragged()) {
			return;
		}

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
			{ onError: drop.showFailed },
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
					measuring={MEASURING}
					onDragStart={drag.handleDragStart}
					onDragMove={drag.handleDragMove}
					onDragEnd={drag.handleDragEnd}
					onDragCancel={drag.handleDragCancel}
				>
					<HomeGrid
						grid={shownGrid}
						dimmedIds={narrowed?.dimmedIds}
						flatEntries={flatEntries}
						categories={categories}
						target={drag.target}
						armedId={drag.armedId}
						isDragDisabled={!!openFolder}
						onOpenEntry={handleOpenEntry}
						onOpenFolder={handleOpenFolder}
						onMove={drop.handleMove}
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
							target={drag.target}
							onOpenEntry={handleOpenEntry}
							onMove={drop.handleMove}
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
						{activeFolder && (
							<div className="size-15 scale-110 rounded-[17px] bg-muted shadow-pop ring-1 ring-border ring-inset" />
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
