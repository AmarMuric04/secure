import { KeyRound } from "lucide-react";

import { Button } from "@/components/ui";

const PasskeysSummary: React.FC<{
	hasPasskeys: boolean;
	onAdd: () => void;
}> = ({ hasPasskeys, onAdd }) => {
	return (
		<div className="grid gap-x-8 gap-y-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
			<div className="flex min-w-0 items-start gap-3.5">
				<KeyRound className="mt-0.5 size-4 shrink-0 text-subtle" />
				<div className="min-w-0">
					<p className="flex items-center gap-2 text-sm font-medium text-foreground">
						Passkeys
						<span className="inline-flex h-5 items-center rounded-full bg-accent px-2 text-xs font-medium text-foreground">
							Recommended
						</span>
					</p>
					<p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
						{hasPasskeys
							? "Asked for every time you sign in"
							: "Confirm sign-ins with Face ID, Touch ID, Windows Hello, your phone or a security key"}
					</p>
				</div>
			</div>

			<Button
				size="sm"
				variant={hasPasskeys ? "outline" : "default"}
				onClick={onAdd}
			>
				Add passkey
			</Button>
		</div>
	);
};

export { PasskeysSummary };
