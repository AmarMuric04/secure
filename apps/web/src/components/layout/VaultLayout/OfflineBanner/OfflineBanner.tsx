import { secure } from "business-logic-secure";
import { CloudUpload, WifiOff } from "lucide-react";

import { cn } from "@/lib/utils";

const OFFLINE_MESSAGE =
	"You're offline. Showing your saved copy; changes need a connection.";

const QUEUEING_MESSAGE =
	"You're offline. Showing your saved copy; new entries, edits and trash sync when you're back.";

const toChangeCount = (count: number) =>
	`${count} ${count === 1 ? "change" : "changes"}`;

const toBannerMessage = ({
	isOffline,
	isQueueing,
	pendingCount,
	isSyncing,
}: {
	isOffline: boolean;
	isQueueing: boolean;
	pendingCount: number;
	isSyncing: boolean;
}) => {
	if (isOffline && pendingCount > 0) {
		return `You're offline. ${toChangeCount(pendingCount)} waiting to sync.`;
	}

	if (isOffline) {
		return isQueueing ? QUEUEING_MESSAGE : OFFLINE_MESSAGE;
	}

	if (pendingCount === 0) {
		return null;
	}

	return isSyncing
		? `Syncing ${toChangeCount(pendingCount)}…`
		: `${toChangeCount(pendingCount)} waiting to sync.`;
};

const OfflineBanner: React.FC = () => {
	const isOffline = secure.app.useIsOffline();
	const offlineCopy = secure.app.useOfflineCopy();
	const { pendingCount, isSyncing } = secure.app.useOutbox();

	const message = toBannerMessage({
		isOffline,
		isQueueing: offlineCopy.isEnabled,
		pendingCount,
		isSyncing,
	});
	const Icon = isOffline ? WifiOff : CloudUpload;

	if (message === null) {
		return null;
	}

	return (
		<div
			role="status"
			className={cn(
				"flex shrink-0 items-center justify-center gap-2 border-b px-4 py-1.5 text-center text-[13px]",
				isOffline
					? "bg-warning-soft text-warning"
					: "bg-muted text-muted-foreground",
			)}
		>
			<Icon className="size-3.5 shrink-0" aria-hidden />
			{message}
		</div>
	);
};

export { OfflineBanner };
