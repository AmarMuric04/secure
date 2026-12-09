import { secure } from "business-logic-secure";
import { formatCountdown } from "formatting-service";
import { Lock } from "lucide-react";

import { PrivateTimerRing } from "@/components/shared/PrivateTimerRing";
import { Button } from "@/components/ui";
import { usePrivateCountdown } from "@/lib/usePrivateCountdown";

const LockPrivateButton: React.FC = () => {
	const privateCategories = secure.vault.usePrivateCategories();
	const { secondsLeft, elapsedShare } = usePrivateCountdown();

	const label = `Hide private categories now (hides by itself in ${formatCountdown(secondsLeft)})`;

	return (
		<Button
			variant="ghost"
			size="icon"
			aria-label={label}
			title={label}
			onClick={privateCategories.close}
			className="size-8 rounded-lg text-muted-foreground"
		>
			<PrivateTimerRing elapsedShare={elapsedShare}>
				<Lock className="size-3" />
			</PrivateTimerRing>
		</Button>
	);
};

export { LockPrivateButton };
