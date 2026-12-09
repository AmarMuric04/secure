import type { useDraggable } from "@dnd-kit/core";
import type { decryptVault } from "business-logic-secure";
import { Lock } from "lucide-react";

import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { cn } from "@/lib/utils";

import { FolderContextMenu } from "../../FolderContextMenu";

const PREVIEW_SIZE = 9;

const FolderTileFace: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	isLocked: boolean;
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
	isLocked,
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
	const label = isLocked
		? `${category.name} folder, private`
		: `${category.name} folder, ${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;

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
					aria-label={label}
					onClick={() => onOpen(category.id)}
					className={cn(
						"grid size-15 gap-1 rounded-[17px] bg-muted/80 p-[5px] ring-1 ring-border transition-[transform,opacity] duration-200 ease-out-quint outline-none ring-inset focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-opacity",
						isDragging && "opacity-30",
						isLocked
							? "place-items-center"
							: "grid-cols-[repeat(3,auto)] content-start",
						isTargeted && "scale-115 bg-accent ring-2 ring-primary",
					)}
				>
					{isLocked ? (
						<Lock aria-hidden className="size-5 text-subtle" />
					) : (
						entries
							.slice(0, PREVIEW_SIZE)
							.map((entry) => (
								<VaultEntryAvatar
									key={entry.id}
									entry={entry}
									size="xs"
								/>
							))
					)}
				</button>
				<span className="w-full truncate px-0.5 text-center text-xs text-foreground/85">
					{category.name}
				</span>
			</div>
		</FolderContextMenu>
	);
};

export { FolderTileFace };
