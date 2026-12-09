import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { decryptVault } from "business-logic-secure";

import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { cn } from "@/lib/utils";

import { DropMarker } from "../DropMarker";
import { FolderContextMenu } from "../FolderContextMenu";

const PREVIEW_SIZE = 9;

const FolderTile: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	isDragDisabled: boolean;
	isDimmed: boolean;
	isTargeted: boolean;
	dropSide: "before" | "after" | null;
	onOpen: (id: string) => void;
	onRename: (
		category: Awaited<
			ReturnType<typeof decryptVault>
		>["categories"][number],
	) => void;
	onDelete: (
		category: Awaited<
			ReturnType<typeof decryptVault>
		>["categories"][number],
	) => void;
}> = ({
	category,
	entries,
	isDragDisabled,
	isDimmed,
	isTargeted,
	dropSide,
	onOpen,
	onRename,
	onDelete,
}) => {
	const dragId = `folder:${category.id}`;
	const draggable = useDraggable({ id: dragId, disabled: isDragDisabled });
	const droppable = useDroppable({ id: dragId, disabled: isDragDisabled });

	const handleRef = (node: HTMLElement | null) => {
		draggable.setNodeRef(node);
		droppable.setNodeRef(node);
	};

	return (
		<FolderContextMenu
			category={category}
			entries={entries}
			onOpen={onOpen}
			onRename={onRename}
			onDelete={onDelete}
		>
			<div
				className={cn(
					"relative flex flex-col items-center gap-1.5 transition-opacity duration-200",
					isDimmed && !isTargeted && "opacity-45",
				)}
			>
				{dropSide && <DropMarker side={dropSide} />}
				<button
					ref={handleRef}
					type="button"
					{...draggable.attributes}
					{...draggable.listeners}
					aria-label={`${category.name} folder, ${entries.length} ${entries.length === 1 ? "entry" : "entries"}`}
					onClick={() => onOpen(category.id)}
					className={cn(
						"grid size-15 grid-cols-3 content-start gap-1 rounded-[17px] bg-muted/80 p-2 ring-1 ring-border transition-[transform,opacity] duration-200 ease-out-quint outline-none ring-inset focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-opacity",
						draggable.isDragging && "opacity-30",
						isTargeted && "scale-115 bg-accent ring-2 ring-primary",
					)}
				>
					{entries.slice(0, PREVIEW_SIZE).map((entry) => (
						<VaultEntryAvatar
							key={entry.id}
							entry={entry}
							size="xs"
						/>
					))}
				</button>
				<span className="w-full truncate px-0.5 text-center text-xs text-foreground/85">
					{category.name}
				</span>
			</div>
		</FolderContextMenu>
	);
};

export { FolderTile };
