import type { buildHomeGrid, decryptVault } from "business-logic-secure";

import { FolderTile } from "../FolderTile";
import { HomeTile } from "../HomeTile";

const GRID_CLASS_NAME =
	"grid animate-reveal grid-cols-4 gap-x-3 gap-y-6 px-4 pb-10 sm:grid-cols-6 sm:px-6 lg:grid-cols-8";

const HomeGrid: React.FC<{
	grid: ReturnType<
		typeof buildHomeGrid<
			Awaited<ReturnType<typeof decryptVault>>["categories"][number],
			Awaited<ReturnType<typeof decryptVault>>["passwords"][number]
		>
	>;
	flatEntries: Awaited<ReturnType<typeof decryptVault>>["passwords"] | null;
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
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
	armedId,
	isDragDisabled,
	onOpenEntry,
	onOpenFolder,
	onMove,
	onTrash,
	onRenameFolder,
	onDeleteFolder,
}) => {
	if (flatEntries) {
		return (
			<div className={GRID_CLASS_NAME}>
				{flatEntries.map((entry) => (
					<HomeTile
						key={entry.id}
						entry={entry}
						categories={categories}
						isArmed={false}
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
		<div className={GRID_CLASS_NAME}>
			{grid.folders.map((folder) => (
				<FolderTile
					key={folder.category.id}
					category={folder.category}
					entries={folder.entries}
					isDropDisabled={isDragDisabled}
					onOpen={onOpenFolder}
					onRename={onRenameFolder}
					onDelete={onDeleteFolder}
				/>
			))}
			{grid.looseEntries.map((entry) => (
				<HomeTile
					key={entry.id}
					entry={entry}
					categories={categories}
					isArmed={armedId === `entry:${entry.id}`}
					isDragDisabled={isDragDisabled}
					onOpen={onOpenEntry}
					onMove={onMove}
					onTrash={onTrash}
				/>
			))}
		</div>
	);
};

export { HomeGrid };
