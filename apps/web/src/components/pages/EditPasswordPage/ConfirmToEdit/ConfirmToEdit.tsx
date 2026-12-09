import { Link } from "@tanstack/react-router";
import { Fingerprint } from "lucide-react";
import { useState } from "react";

import { Button, EmptyState } from "@/components/ui";

const ConfirmToEdit: React.FC<{
	entryId: string;
	onConfirm: () => Promise<boolean>;
}> = ({ entryId, onConfirm }) => {
	const [isConfirming, setIsConfirming] = useState(false);

	const handleConfirm = async () => {
		setIsConfirming(true);
		await onConfirm();
		setIsConfirming(false);
	};

	return (
		<EmptyState
			className="animate-reveal"
			icon={<Fingerprint />}
			title="Confirm it’s you to edit"
			description="This entry asks for your passkey before its password is shown."
			action={
				<div className="flex gap-2">
					<Button asChild variant="ghost">
						<Link to="/vault" search={{ entry: entryId }}>
							Cancel
						</Link>
					</Button>
					<Button
						isLoading={isConfirming}
						onClick={() => void handleConfirm()}
					>
						Confirm
					</Button>
				</div>
			}
		/>
	);
};

export { ConfirmToEdit };
