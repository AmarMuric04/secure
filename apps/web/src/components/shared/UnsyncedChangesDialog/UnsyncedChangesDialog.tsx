import { ConfirmDialog } from "@/components/ui";

const toLossMessage = (pendingCount: number) =>
	pendingCount === 1
		? "1 change hasn't synced and will be lost."
		: `${pendingCount} changes haven't synced and will be lost.`;

const UnsyncedChangesDialog: React.FC<{
	pendingCount: number;
	confirmText: string;
	isLoading: boolean;
	onClose: () => void;
	onConfirm: () => void;
}> = ({ pendingCount, confirmText, isLoading, onClose, onConfirm }) => {
	return (
		<ConfirmDialog
			isOpen
			onClose={onClose}
			onConfirm={onConfirm}
			title="Changes haven't synced"
			message={toLossMessage(pendingCount)}
			confirmText={confirmText}
			isLoading={isLoading}
		/>
	);
};

export { UnsyncedChangesDialog };
