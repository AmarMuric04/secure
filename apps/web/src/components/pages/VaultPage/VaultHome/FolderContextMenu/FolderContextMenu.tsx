import type { decryptVault } from "business-logic-secure";

import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuTrigger,
} from "@/components/ui";
import { useMediaQuery } from "@/lib/useMediaQuery";

import { FolderMenuItems } from "./FolderMenuItems";

const FolderContextMenu: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	children: React.ReactNode;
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
}> = ({ category, entries, children, onOpen, onRename, onDelete }) => {
	const isTouch = useMediaQuery("(pointer: coarse)");

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild disabled={isTouch}>
				{children}
			</ContextMenuTrigger>
			<ContextMenuContent className="w-52">
				<FolderMenuItems
					category={category}
					entries={entries}
					onOpen={onOpen}
					onRename={onRename}
					onDelete={onDelete}
				/>
			</ContextMenuContent>
		</ContextMenu>
	);
};

export { FolderContextMenu };
