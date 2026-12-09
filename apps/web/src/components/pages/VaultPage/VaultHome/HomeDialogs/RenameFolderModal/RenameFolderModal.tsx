import { type decryptVault, secure } from "business-logic-secure";
import { useState } from "react";

import { Button, Modal, useToast } from "@/components/ui";

const RenameFolderModal: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	onClose: () => void;
}> = ({ category, onClose }) => {
	const { addToast } = useToast();
	const renameFolder = secure.vault.useRenameFolder();

	const [name, setName] = useState(category.name);

	const trimmed = name.trim();

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();

		if (trimmed && trimmed !== category.name) {
			renameFolder.mutate(
				{ id: category.id, name: trimmed, isAutoNamed: false },
				{
					onError: (error) =>
						addToast({
							type: "error",
							title: "Not renamed",
							message: error.message,
						}),
				},
			);
		}

		onClose();
	};

	return (
		<Modal isOpen title="Rename folder" size="sm" onClose={onClose}>
			<form className="space-y-6" onSubmit={handleSubmit}>
				<input
					aria-label="Folder name"
					placeholder="Folder name"
					autoFocus
					spellCheck={false}
					value={name}
					onChange={(event) => setName(event.target.value)}
					className="h-10 w-full border-b border-input bg-transparent text-lg font-medium tracking-tight outline-none placeholder:text-subtle focus:border-foreground"
				/>

				<div className="flex justify-end gap-2">
					<Button type="button" variant="ghost" onClick={onClose}>
						Cancel
					</Button>
					<Button type="submit" disabled={!trimmed}>
						Rename
					</Button>
				</div>
			</form>
		</Modal>
	);
};

export { RenameFolderModal };
