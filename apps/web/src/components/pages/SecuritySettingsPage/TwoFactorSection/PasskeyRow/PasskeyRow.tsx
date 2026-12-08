import { formatRelativeTime } from "formatting-service";

import { Button } from "@/components/ui";

const PasskeyRow: React.FC<{
	passkey: {
		id: string;
		name: string;
		createdAt: string;
		lastUsedAt: string | null;
	};
	onRemove: (passkey: { id: string; name: string }) => void;
}> = ({ passkey, onRemove }) => {
	const usage = passkey.lastUsedAt
		? `last used ${formatRelativeTime(passkey.lastUsedAt)}`
		: "not used yet";

	return (
		<div className="flex items-center gap-3.5 py-3.5 pl-7.5">
			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-medium">{passkey.name}</p>
				<p className="truncate text-[13px] text-subtle">
					Added {formatRelativeTime(passkey.createdAt)}, {usage}
				</p>
			</div>

			<Button variant="ghost" size="sm" onClick={() => onRemove(passkey)}>
				Remove
			</Button>
		</div>
	);
};

export { PasskeyRow };
