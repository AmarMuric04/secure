import { secure } from "business-logic-secure";
import { Lock } from "lucide-react";

import { Button } from "@/components/ui";

const LockPrivateButton: React.FC = () => {
	const privateCategories = secure.vault.usePrivateCategories();

	return (
		<Button
			variant="ghost"
			size="icon"
			aria-label="Hide private categories"
			title="Hide private categories"
			onClick={privateCategories.close}
			className="size-8 rounded-lg text-muted-foreground"
		>
			<Lock />
		</Button>
	);
};

export { LockPrivateButton };
