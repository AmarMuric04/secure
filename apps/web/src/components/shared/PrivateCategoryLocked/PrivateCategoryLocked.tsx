import { Lock } from "lucide-react";

import { UnlockPrivateButton } from "@/components/shared/UnlockPrivateButton";
import { EmptyState } from "@/components/ui";

const PrivateCategoryLocked: React.FC<{ name: string }> = ({ name }) => {
	return (
		<EmptyState
			className="animate-reveal"
			icon={<Lock />}
			title={`${name} is private`}
			description="Confirm it’s you to show its entries. They stay visible for 5 minutes, or until the vault locks."
			action={<UnlockPrivateButton />}
		/>
	);
};

export { PrivateCategoryLocked };
