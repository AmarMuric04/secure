import { useDraggable, useDroppable } from "@dnd-kit/core";
import type { decryptVault } from "business-logic-secure";
import { memo, useCallback } from "react";

import { EntryTileFace } from "./EntryTileFace";

const MemoEntryTileFace = memo(EntryTileFace);

const HomeTile: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	isArmed: boolean;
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
	isDragDisabled,
	onOpen,
	onMove,
	onTrash,
}) => {
	const dragId = `entry:${entry.id}`;
	const {
		setNodeRef: setDragNode,
		attributes,
		listeners,
		isDragging,
	} = useDraggable({
		id: dragId,
		disabled: isDragDisabled,
	});
	const { setNodeRef: setDropNode } = useDroppable({
		id: dragId,
		disabled: isDragDisabled,
	});

	const handleRef = useCallback(
		(node: HTMLElement | null) => {
			setDragNode(node);
			setDropNode(node);
		},
		[setDragNode, setDropNode],
	);

	return (
		<MemoEntryTileFace
			entry={entry}
			categories={categories}
			isArmed={isArmed}
			isDragging={isDragging}
			dragRef={handleRef}
			attributes={attributes}
			listeners={listeners}
			onOpen={onOpen}
			onMove={onMove}
			onTrash={onTrash}
		/>
	);
};

export { HomeTile };
