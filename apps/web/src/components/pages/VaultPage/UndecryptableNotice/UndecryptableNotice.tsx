import { type decryptVault, secure } from "business-logic-secure";
import { AlertTriangle } from "lucide-react";
import { useState } from "react";

import { ConfirmDialog, useToast } from "@/components/ui";

import { RecoverEntriesModal } from "./RecoverEntriesModal";

const ACTION_CLASS_NAME =
	"font-medium underline decoration-current/40 underline-offset-2 transition-colors hover:decoration-current";

const UndecryptableNotice: React.FC<{
	entries: Awaited<ReturnType<typeof decryptVault>>["undecryptable"];
}> = ({ entries }) => {
	const deleteUndecryptable = secure.vault.useDeleteUndecryptable();
	const { addToast } = useToast();

	const [isRecoverOpen, setIsRecoverOpen] = useState(false);
	const [isDeleteOpen, setIsDeleteOpen] = useState(false);

	const count = entries.length;
	const countLabel = count === 1 ? "1 entry" : `${count} entries`;

	const handleDelete = () => {
		deleteUndecryptable.mutate(entries, {
			onSuccess: () => {
				setIsDeleteOpen(false);
				addToast({ type: "success", title: `Deleted ${countLabel}` });
			},
			onError: (error) => {
				setIsDeleteOpen(false);
				addToast({
					type: "error",
					title: "Couldn't delete them all",
					message: error.message,
				});
			},
		});
	};

	return (
		<>
			<div className="mx-2 mb-2 flex items-start gap-3 rounded-xl bg-warning-soft p-3 text-warning">
				<AlertTriangle className="mt-0.5 size-4 shrink-0" />
				<div className="min-w-0 flex-1 space-y-0.5 text-[13px]">
					<p className="font-medium">
						{countLabel} could not be decrypted
					</p>
					<p className="opacity-85">
						They were encrypted with a different key, so they are
						hidden. They have not been deleted.
					</p>
					<div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
						<button
							type="button"
							onClick={() => setIsRecoverOpen(true)}
							className={ACTION_CLASS_NAME}
						>
							Try to recover them
						</button>
						<button
							type="button"
							onClick={() => setIsDeleteOpen(true)}
							className={ACTION_CLASS_NAME}
						>
							Delete them
						</button>
					</div>
				</div>
			</div>

			<RecoverEntriesModal
				isOpen={isRecoverOpen}
				entries={entries}
				onClose={() => setIsRecoverOpen(false)}
			/>

			<ConfirmDialog
				isOpen={isDeleteOpen}
				title={`Delete ${countLabel} for good?`}
				message="They can't be opened with your master password, and deleting them can't be undone. Entries saved before you had a master password, while signed in with Google, can never be opened again."
				confirmText="Delete for good"
				isLoading={deleteUndecryptable.isPending}
				onConfirm={handleDelete}
				onClose={() => setIsDeleteOpen(false)}
			/>
		</>
	);
};

export { UndecryptableNotice };
