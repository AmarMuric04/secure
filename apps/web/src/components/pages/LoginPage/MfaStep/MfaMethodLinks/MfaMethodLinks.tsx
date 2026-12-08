const SWITCH_LABELS = {
	passkey: "Use your passkey instead",
	totp: "Use your authenticator app instead",
	backup: "Use a backup code instead",
};

const MfaMethodLinks: React.FC<{
	methods: ("passkey" | "totp" | "backup")[];
	onSelect: (method: "passkey" | "totp" | "backup") => void;
}> = ({ methods, onSelect }) => {
	return (
		<div className="flex flex-col items-start gap-2">
			{methods.map((method) => (
				<button
					key={method}
					type="button"
					className="rounded-md text-sm text-muted-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
					onClick={() => onSelect(method)}
				>
					{SWITCH_LABELS[method]}
				</button>
			))}
		</div>
	);
};

export { MfaMethodLinks };
