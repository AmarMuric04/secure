import { type decryptVault, secure } from "business-logic-secure";

import { ConfirmDialog, useToast } from "@/components/ui";

const TrashEntryDialog: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	onClose: () => void;
}> = ({ entry, onClose }) => {
	const { addToast } = useToast();
	const deletePassword = secure.vault.useDeletePassword();

	const handleConfirm = () => {
		deletePassword.mutate(
			{ id: entry.id, isPermanent: false },
			{
				onSuccess: () => {
					onClose();
					addToast({
						type: "success",
						title: "Moved to trash",
						message: "You can restore it from the trash",
					});
				},
				onError: (error) =>
					addToast({
						type: "error",
						title: "Not moved to trash",
						message: error.message,
					}),
			},
		);
	};

	return (
		<ConfirmDialog
			isOpen
			onClose={onClose}
			onConfirm={handleConfirm}
			title="Move to trash"
			message={`Move "${entry.title}" to trash? You can restore it later.`}
			confirmText="Move to trash"
			isLoading={deletePassword.isPending}
		/>
	);
};

export { TrashEntryDialog };
