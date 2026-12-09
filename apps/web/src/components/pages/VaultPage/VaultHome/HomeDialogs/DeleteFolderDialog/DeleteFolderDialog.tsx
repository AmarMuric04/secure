import { type decryptVault, secure } from "business-logic-secure";

import { ConfirmDialog, useToast } from "@/components/ui";
import { usePrivateAccess } from "@/lib/usePrivateAccess";

const DeleteFolderDialog: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	onClose: () => void;
}> = ({ category, onClose }) => {
	const { addToast } = useToast();
	const deleteCategory = secure.vault.useDeleteCategory();
	const requestPrivateAccess = usePrivateAccess();

	const handleConfirm = async () => {
		if (!(await requestPrivateAccess(category))) {
			return;
		}

		deleteCategory.mutate(
			{ id: category.id },
			{
				onSuccess: () => {
					onClose();
					addToast({
						type: "success",
						title: "Folder deleted",
						message: `${category.name} was deleted`,
					});
				},
				onError: (error) =>
					addToast({
						type: "error",
						title: "Folder not deleted",
						message: error.message,
					}),
			},
		);
	};

	return (
		<ConfirmDialog
			isOpen
			onClose={onClose}
			onConfirm={() => void handleConfirm()}
			title="Delete folder"
			message={`Delete "${category.name}"? The entries in it stay in your vault, outside any folder.`}
			confirmText="Delete folder"
			isLoading={deleteCategory.isPending}
		/>
	);
};

export { DeleteFolderDialog };
