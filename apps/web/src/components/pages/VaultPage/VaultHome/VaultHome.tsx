import { DndContext, DragOverlay, MeasuringStrategy } from "@dnd-kit/core";
import { useNavigate } from "@tanstack/react-router";
import {
	buildHomeGrid,
	narrowHomeGrid,
	previewHomeGrid,
	type decryptVault,
	filterVaultEntries,
	secure,
	sortVaultEntries,
} from "business-logic-secure";
import { useMemo, useState } from "react";

import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { useStableCallback } from "@/lib/useStableCallback";

import { OrganiseBanner } from "../OrganiseBanner";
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
const toTileId = (dropId: string) => dropId.slice(dropId.indexOf(":") + 1);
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
	const [held, setHeld] = useState<{
		activeId: string;
		placement: { id: string; side: "before" | "after" };
		data: typeof vault.data;
	} | null>(null);

	const passwords = vault.data?.passwords ?? [];
	const categories = vault.data?.categories ?? [];
	const grid = useMemo(
		() =>
			buildHomeGrid({
				categories: vault.data?.categories ?? [],
				entries: vault.data?.passwords ?? [],
				layout: vault.data?.layout ?? {},
			}),
		[vault.data],
	);
	const matches = filterVaultEntries({
		entries: passwords,
		query,
		categoryId: null,
		isWeakOnly: false,
		isFavoritesOnly,
	});
	const narrowed = useMemo(
		() =>
			query
				? narrowHomeGrid({
						grid,
						query,
						matchingIds: new Set(
							filterVaultEntries({
								entries: vault.data?.passwords ?? [],
								query,
								categoryId: null,
								isWeakOnly: false,
								isFavoritesOnly: false,
							}).map(({ id }) => id),
						),
					})
				: null,
		[grid, query, vault.data],
	);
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

	const handleMove = useStableCallback(drop.handleMove);

	const handleDrop = (dropped: Parameters<typeof drop.handleDrop>[0]) => {
		const isPlaced = drop.handleDrop(dropped);

		if (isPlaced && dropped.placement) {
			setHeld({
				activeId: dropped.activeId,
				placement: dropped.placement,
				data: vault.data,
			});
		}
	};

	const drag = useHomeDrag({
		onDrop: handleDrop,
		onLeaveFolder: () => handleCloseFolder(),
		isPlacementOff: !!query,
	});

	const settling = held?.data === vault.data ? held : null;
	const previewActiveId = drag.activeId ?? settling?.activeId ?? null;
	const previewPlacement = drag.placement ?? settling?.placement ?? null;
	const previewGrid = previewHomeGrid({
		grid: shownGrid,
		entries: passwords,
		activeId: previewActiveId ? toTileId(previewActiveId) : null,
		placement: previewPlacement
			? {
					targetId: toTileId(previewPlacement.id),
					side: previewPlacement.side,
				}
			: null,
	});
	const shownOpenFolder = findOpenFolder(previewGrid.folders);

	const activeEntry = passwords.find(
		(entry) => `${ENTRY_PREFIX}${entry.id}` === drag.activeId,
	);
	const activeFolder = grid.folders.find(
		(folder) => `${FOLDER_PREFIX}${folder.category.id}` === drag.activeId,
	);

	const handleOpenEntry = useStableCallback((id: string) => {
		if (drag.wasJustDragged()) {
			return;
		}

		void navigate({
			to: "/vault",
			search: (previous) => ({ ...previous, entry: id }),
		});
	});

	const handleOpenFolder = useStableCallback((id: string) => {
		if (drag.wasJustDragged()) {
			return;
		}

		void navigate({
			to: "/vault",
			search: (previous) => ({ ...previous, category: id }),
		});
	});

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

	const handleTrash = useStableCallback(
		(
			entry: Awaited<
				ReturnType<typeof decryptVault>
			>["passwords"][number],
		) => {
			setDialog({ kind: "trash", entry });
		},
	);

	const handleRenameFolder = useStableCallback(
		(
			category: Awaited<
				ReturnType<typeof decryptVault>
			>["categories"][number],
		) => {
			setDialog({ kind: "rename", category });
		},
	);

	const handleDeleteFolder = useStableCallback(
		(
			category: Awaited<
				ReturnType<typeof decryptVault>
			>["categories"][number],
		) => {
			setDialog({ kind: "delete", category });
		},
	);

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

			{vault.data && <OrganiseBanner vault={vault.data} />}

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
						grid={previewGrid}
						dimmedIds={narrowed?.dimmedIds}
						flatEntries={flatEntries}
						categories={categories}
						target={drag.target}
						armedId={drag.armedId}
						isDragDisabled={!!openFolder}
						onOpenEntry={handleOpenEntry}
						onOpenFolder={handleOpenFolder}
						onMove={handleMove}
						onTrash={handleTrash}
						onRenameFolder={handleRenameFolder}
						onDeleteFolder={handleDeleteFolder}
					/>

					{shownOpenFolder && (
						<FolderView
							key={`${shownOpenFolder.category.id}-${shownOpenFolder.category.name}`}
							category={shownOpenFolder.category}
							entries={shownOpenFolder.entries}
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
