import { useState } from "react";

import { Button } from "@/components/ui";
import { usePrivateAccess } from "@/lib/usePrivateAccess";

const UnlockPrivateButton: React.FC<{
	variant?: React.ComponentProps<typeof Button>["variant"];
	size?: React.ComponentProps<typeof Button>["size"];
	className?: string;
}> = ({ variant, size, className }) => {
	const requestPrivateAccess = usePrivateAccess();

	const [isConfirming, setIsConfirming] = useState(false);

	const handleUnlock = async () => {
		setIsConfirming(true);
		await requestPrivateAccess();
		setIsConfirming(false);
	};

	return (
		<Button
			variant={variant}
			size={size}
			isLoading={isConfirming}
			className={className}
			onClick={() => void handleUnlock()}
		>
			Unlock
		</Button>
	);
};

export { UnlockPrivateButton };
