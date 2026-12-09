import { useDroppable } from "@dnd-kit/core";
import type { buildHomeGrid, decryptVault } from "business-logic-secure";

import { FolderTile } from "../FolderTile";
import { HomeTile } from "../HomeTile";

const GRID_CLASS_NAME =
	"grid animate-reveal grid-cols-4 gap-x-3 gap-y-6 px-4 pb-10 sm:grid-cols-6 sm:px-6 lg:grid-cols-8";

const readDropSide = ({
	target,
	id,
}: {
	target: { id: string; zone: "before" | "after" | "center" } | null;
	id: string;
}) => (target?.id === id && target.zone !== "center" ? target.zone : null);

const HomeGrid: React.FC<{
	grid: ReturnType<
		typeof buildHomeGrid<
			Awaited<ReturnType<typeof decryptVault>>["categories"][number],
			Awaited<ReturnType<typeof decryptVault>>["passwords"][number]
		>
	>;
	flatEntries: Awaited<ReturnType<typeof decryptVault>>["passwords"] | null;
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	target: { id: string; zone: "before" | "after" | "center" } | null;
	dimmedIds?: Set<string>;
	armedId: string | null;
	isDragDisabled: boolean;
	onOpenEntry: (id: string) => void;
	onOpenFolder: (id: string) => void;
	onMove: (move: { id: string; categoryId: string | null }) => void;
	onTrash: (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => void;
	onRenameFolder: (
		category: Awaited<
			ReturnType<typeof decryptVault>
		>["categories"][number],
	) => void;
	onDeleteFolder: (
		category: Awaited<
			ReturnType<typeof decryptVault>
		>["categories"][number],
	) => void;
}> = ({
	grid,
	flatEntries,
	categories,
	target,
	dimmedIds,
	armedId,
	isDragDisabled,
	onOpenEntry,
	onOpenFolder,
	onMove,
	onTrash,
	onRenameFolder,
	onDeleteFolder,
}) => {
	const { setNodeRef } = useDroppable({
		id: "grid",
		disabled: isDragDisabled || !!flatEntries,
	});

	if (flatEntries) {
		return (
			<div className={GRID_CLASS_NAME}>
				{flatEntries.map((entry) => (
					<HomeTile
						key={entry.id}
						entry={entry}
						categories={categories}
						isArmed={false}
						dropSide={null}
						isDragDisabled
						onOpen={onOpenEntry}
						onMove={onMove}
						onTrash={onTrash}
					/>
				))}
			</div>
		);
	}

	return (
		<div ref={setNodeRef} className={GRID_CLASS_NAME}>
			{grid.tiles.map((tile) =>
				tile.kind === "folder" ? (
					<FolderTile
						key={tile.id}
						category={tile.folder.category}
						entries={tile.folder.entries}
						isDragDisabled={isDragDisabled}
						isDimmed={!!dimmedIds?.has(tile.id)}
						isTargeted={
							target?.id === `folder:${tile.id}` &&
							target.zone === "center"
						}
						dropSide={readDropSide({
							target,
							id: `folder:${tile.id}`,
						})}
						onOpen={onOpenFolder}
						onRename={onRenameFolder}
						onDelete={onDeleteFolder}
					/>
				) : (
					<HomeTile
						key={tile.id}
						entry={tile.entry}
						categories={categories}
						isArmed={armedId === `entry:${tile.id}`}
						dropSide={readDropSide({
							target,
							id: `entry:${tile.id}`,
						})}
						isDragDisabled={isDragDisabled}
						onOpen={onOpenEntry}
						onMove={onMove}
						onTrash={onTrash}
					/>
				),
			)}
		</div>
	);
};

export { HomeGrid };
