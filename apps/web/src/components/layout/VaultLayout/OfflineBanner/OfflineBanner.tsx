import { secure } from "business-logic-secure";
import { WifiOff } from "lucide-react";

const OFFLINE_MESSAGE =
	"You're offline. Showing your saved copy; changes need a connection.";

const OfflineBanner: React.FC = () => {
	const isOffline = secure.app.useIsOffline();

	if (!isOffline) {
		return null;
	}

	return (
		<div
			role="status"
			className="flex shrink-0 items-center justify-center gap-2 border-b bg-warning-soft px-4 py-1.5 text-center text-[13px] text-warning"
		>
			<WifiOff className="size-3.5 shrink-0" aria-hidden />
			{OFFLINE_MESSAGE}
		</div>
	);
};

export { OfflineBanner };
