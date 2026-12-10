import { secure } from "business-logic-secure";

import { useToast } from "@/components/ui";

const toNoticeToast = ({
	reason,
	title,
	copyTitle,
}: {
	reason: "changed" | "deleted" | "trashSkipped";
	title: string | null;
	copyTitle: string | null;
}) => {
	const name = title ?? "An entry";

	if (reason === "trashSkipped") {
		return {
			title: "Not moved to trash",
			message: `${name} was changed elsewhere, so it stayed in your vault.`,
		};
	}

	return {
		title: "Kept both versions",
		message: `${name} was ${reason === "changed" ? "changed" : "deleted"} elsewhere. Your offline edit was saved as “${copyTitle}”.`,
	};
};

const OutboxSync: React.FC = () => {
	const { addToast } = useToast();

	const handleSynced = ({
		syncedCount,
		notices,
	}: {
		syncedCount: number;
		notices: Parameters<typeof toNoticeToast>[0][];
	}) => {
		addToast({
			type: "success",
			title: `Synced ${syncedCount} ${syncedCount === 1 ? "change" : "changes"}`,
		});

		for (const notice of notices) {
			addToast({ type: "warning", ...toNoticeToast(notice) });
		}
	};

	const handleError = (error: Error) => {
		addToast({
			type: "error",
			title: "Offline changes didn't sync",
			message: error.message,
		});
	};

	secure.app.useOutboxSync({ onSynced: handleSynced, onError: handleError });

	return null;
};

export { OutboxSync };
