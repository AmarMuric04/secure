import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { decryptVault } from "business-logic-secure";

import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { cn } from "@/lib/utils";

import { DropMarker } from "../DropMarker";
import { EntryContextMenu } from "../EntryContextMenu";

const HomeTile: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	isArmed: boolean;
	dropSide: "before" | "after" | null;
	isDragDisabled: boolean;
	onOpen: (id: string) => void;
	onMove: (move: { id: string; categoryId: string | null }) => void;
	onTrash: (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => void;
}> = ({
	entry,
	categories,
	isArmed,
	dropSide,
	isDragDisabled,
	onOpen,
	onMove,
	onTrash,
}) => {
	const dragId = `entry:${entry.id}`;
	const draggable = useDraggable({
		id: dragId,
		disabled: isDragDisabled,
	});
	const droppable = useDroppable({ id: dragId, disabled: isDragDisabled });

	const handleRef = (node: HTMLElement | null) => {
		draggable.setNodeRef(node);
		droppable.setNodeRef(node);
	};

	return (
		<EntryContextMenu
			entry={entry}
			categories={categories}
			onOpen={onOpen}
			onMove={onMove}
			onTrash={onTrash}
		>
			<div className="relative flex flex-col items-center gap-1.5">
				{dropSide && <DropMarker side={dropSide} />}
				<button
					ref={handleRef}
					type="button"
					{...draggable.attributes}
					{...draggable.listeners}
					aria-label={entry.title}
					onClick={() => onOpen(entry.id)}
					className={cn(
						"rounded-[17px] transition-[transform,opacity] duration-200 ease-out-quint outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-opacity",
						draggable.isDragging && "opacity-30",
						isArmed && "scale-115",
					)}
				>
					<VaultEntryAvatar
						entry={entry}
						size="lg"
						className={cn(
							"shadow-[0_1px_2px_rgb(0_0_0/0.08)]",
							isArmed && "ring-2 ring-primary",
						)}
					/>
				</button>
				<span className="w-full truncate px-0.5 text-center text-xs text-foreground/85">
					{entry.title}
				</span>
			</div>
		</EntryContextMenu>
	);
};

export { HomeTile };
