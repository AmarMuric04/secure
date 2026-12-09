import { secure } from "business-logic-secure";
import { formatCountdown } from "formatting-service";
import { LockOpen } from "lucide-react";

import { PrivateTimerRing } from "@/components/shared/PrivateTimerRing";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@/components/ui";
import { usePrivateCountdown } from "@/lib/usePrivateCountdown";

const PrivateTimerCard: React.FC = () => {
	const privateCategories = secure.vault.usePrivateCategories();
	const { secondsLeft, elapsedShare } = usePrivateCountdown();

	const countdown = formatCountdown(secondsLeft);

	if (!privateCategories.isOpen) {
		return null;
	}

	return (
		<>
			<div className="flex animate-reveal items-center gap-2.5 rounded-lg px-2.5 py-2 ring-1 ring-sidebar-border group-data-[collapsible=icon]:hidden">
				<PrivateTimerRing elapsedShare={elapsedShare} className="-mx-1">
					<LockOpen className="size-3 text-subtle" />
				</PrivateTimerRing>
				<div className="min-w-0 leading-tight">
					<p className="text-xs text-subtle">Private hides in</p>
					<p className="text-sm font-medium tabular-nums">
						{countdown}
					</p>
				</div>
				<Button
					variant="ghost"
					size="sm"
					className="ml-auto h-7 rounded-md px-2.5 text-foreground hover:bg-sidebar-accent"
					onClick={privateCategories.close}
				>
					Hide
				</Button>
			</div>

			<Tooltip>
				<TooltipTrigger asChild>
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={`Hide private categories, hides by itself in ${countdown}`}
						className="hidden rounded-lg text-muted-foreground group-data-[collapsible=icon]:inline-flex hover:bg-sidebar-accent"
						onClick={privateCategories.close}
					>
						<PrivateTimerRing elapsedShare={elapsedShare}>
							<LockOpen className="size-3" />
						</PrivateTimerRing>
					</Button>
				</TooltipTrigger>
				<TooltipContent side="right">
					Hide private categories (hides in {countdown})
				</TooltipContent>
			</Tooltip>
		</>
	);
};

export { PrivateTimerCard };
