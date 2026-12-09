import type { decryptVault } from "business-logic-secure";

import {
	ContextMenu,
	ContextMenuContent,
	ContextMenuTrigger,
} from "@/components/ui";
import { useMediaQuery } from "@/lib/useMediaQuery";

import { EntryMenuItems } from "./EntryMenuItems";

const EntryContextMenu: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	children: React.ReactNode;
	onOpen: (id: string) => void;
	onMove: (move: { id: string; categoryId: string | null }) => void;
	onTrash: (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => void;
}> = ({ entry, categories, children, onOpen, onMove, onTrash }) => {
	const isTouch = useMediaQuery("(pointer: coarse)");

	return (
		<ContextMenu>
			<ContextMenuTrigger asChild disabled={isTouch}>
				{children}
			</ContextMenuTrigger>
			<ContextMenuContent className="w-52">
				<EntryMenuItems
					entry={entry}
					categories={categories}
					onOpen={onOpen}
					onMove={onMove}
					onTrash={onTrash}
				/>
			</ContextMenuContent>
		</ContextMenu>
	);
};

export { EntryContextMenu };
