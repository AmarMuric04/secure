import { useDraggable, useDroppable } from "@dnd-kit/core";
import { type decryptVault, secure } from "business-logic-secure";
import { memo, useCallback } from "react";

import { FolderTileFace } from "./FolderTileFace";

const MemoFolderTileFace = memo(FolderTileFace);

const FolderTile: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	isDragDisabled: boolean;
	isDimmed: boolean;
	isTargeted: boolean;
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
	onOpen,
	onRename,
	onDelete,
}) => {
	const privateCategories = secure.vault.usePrivateCategories();

	const isLocked = category.isPrivate && !privateCategories.isOpen;
	const dragId = `folder:${category.id}`;
	const {
		setNodeRef: setDragNode,
		attributes,
		listeners,
		isDragging,
	} = useDraggable({ id: dragId, disabled: isDragDisabled || isLocked });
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
		<MemoFolderTileFace
			category={category}
			entries={entries}
			isLocked={isLocked}
			isDimmed={isDimmed}
			isTargeted={isTargeted}
			isDragging={isDragging}
			dragRef={handleRef}
			attributes={attributes}
			listeners={listeners}
			onOpen={onOpen}
			onRename={onRename}
			onDelete={onDelete}
		/>
	);
};

export { FolderTile };
