import { secure } from "business-logic-secure";
import { formatCountdown } from "formatting-service";
import { Lock } from "lucide-react";
import { useEffect, useState } from "react";

import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui";

const AutoLockCard: React.FC<{ lockAtRef: React.RefObject<number> }> = ({
	lockAtRef,
}) => {
	const { lock } = secure.vault.useVaultLock();

	const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

	const countdown = secondsLeft === null ? "—" : formatCountdown(secondsLeft);

	useEffect(() => {
		const intervalId = window.setInterval(
			() => setSecondsLeft((lockAtRef.current - Date.now()) / 1_000),
			1_000,
		);

		return () => window.clearInterval(intervalId);
	}, [lockAtRef]);

	return (
		<div className="relative">
			<div className="flex items-center gap-2.5 overflow-hidden rounded-lg px-2.5 py-2 ring-1 ring-sidebar-border transition-[box-shadow] duration-200 group-data-[collapsible=icon]:ring-transparent">
				<span className="-mx-1 grid size-6 shrink-0 place-items-center group-data-[collapsible=icon]:opacity-0">
					<Lock className="size-4 text-subtle" />
				</span>
				<div className="min-w-0 leading-tight whitespace-nowrap transition-[opacity,visibility] delay-100 duration-200 group-data-[collapsible=icon]:invisible group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:delay-0 group-data-[collapsible=icon]:duration-75">
					<p className="text-xs text-subtle">Auto-lock in</p>
					<p className="text-sm font-medium tabular-nums">
						{countdown}
					</p>
				</div>
				<Button
					variant="ghost"
					size="sm"
					className="ml-auto h-7 rounded-md px-2.5 text-foreground transition-[opacity,visibility] delay-100 duration-200 group-data-[collapsible=icon]:invisible group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:delay-0 group-data-[collapsible=icon]:duration-75 hover:bg-sidebar-accent"
					onClick={lock}
				>
					Lock
				</Button>
			</div>

			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={`Lock vault, auto-locks in ${countdown}`}
						className="invisible absolute top-1/2 left-0 size-9 -translate-y-1/2 rounded-lg text-muted-foreground group-data-[collapsible=icon]:visible hover:bg-sidebar-accent"
						onClick={lock}
					>
						<Lock />
					</Button>
				</TooltipTrigger>
				<TooltipContent side="right">
					Lock vault (auto-locks in {countdown})
				</TooltipContent>
			</Tooltip>
		</div>
	);
};

export { AutoLockCard };
