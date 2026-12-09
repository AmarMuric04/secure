import type { useDraggable } from "@dnd-kit/core";
import type { decryptVault } from "business-logic-secure";

import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { cn } from "@/lib/utils";

import { FolderContextMenu } from "../../FolderContextMenu";

const PREVIEW_SIZE = 9;

const FolderTileFace: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	isDimmed: boolean;
	isTargeted: boolean;
	isDragging: boolean;
	dragRef: (node: HTMLElement | null) => void;
	attributes: ReturnType<typeof useDraggable>["attributes"];
	listeners: ReturnType<typeof useDraggable>["listeners"];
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
	isDimmed,
	isTargeted,
	isDragging,
	dragRef,
	attributes,
	listeners,
	onOpen,
	onRename,
	onDelete,
}) => {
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
				<button
					ref={dragRef}
					type="button"
					{...attributes}
					{...listeners}
					aria-label={`${category.name} folder, ${entries.length} ${entries.length === 1 ? "entry" : "entries"}`}
					onClick={() => onOpen(category.id)}
					className={cn(
						"grid size-15 grid-cols-3 content-start gap-1 rounded-[17px] bg-muted/80 p-2 ring-1 ring-border transition-[transform,opacity] duration-200 ease-out-quint outline-none ring-inset focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-opacity",
						isDragging && "opacity-30",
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

export { FolderTileFace };
