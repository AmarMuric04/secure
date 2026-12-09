import {
	type decryptVault,
	readFolderNaming,
	secure,
} from "business-logic-secure";
import { FolderOpen, Pencil, Sparkles, Trash2 } from "lucide-react";

import {
	ContextMenuItem,
	ContextMenuSeparator,
	useToast,
} from "@/components/ui";

const FolderMenuItems: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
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
}> = ({ category, entries, onOpen, onRename, onDelete }) => {
	const { addToast } = useToast();
	const renameFolder = secure.vault.useRenameFolder();

	const { suggestion, shouldRecommend } = readFolderNaming({
		category,
		entries,
	});

	const handleUseSuggestion = () => {
		if (!suggestion) {
			return;
		}

		renameFolder.mutate(
			{ id: category.id, name: suggestion.name, isAutoNamed: true },
			{
				onError: (error) =>
					addToast({
						type: "error",
						title: "Not renamed",
						message: error.message,
					}),
			},
		);
	};

	return (
		<>
			<ContextMenuItem onSelect={() => onOpen(category.id)}>
				<FolderOpen />
				Open
			</ContextMenuItem>
			<ContextMenuItem onSelect={() => onRename(category)}>
				<Pencil />
				Rename…
			</ContextMenuItem>
			{shouldRecommend && suggestion && (
				<ContextMenuItem onSelect={handleUseSuggestion}>
					<Sparkles />
					Rename to {suggestion.name}
				</ContextMenuItem>
			)}

			<ContextMenuSeparator />

			<ContextMenuItem
				variant="destructive"
				onSelect={() => onDelete(category)}
			>
				<Trash2 />
				Delete folder
			</ContextMenuItem>
		</>
	);
};

export { FolderMenuItems };
