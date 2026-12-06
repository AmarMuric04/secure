import { Link } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";

import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { Button, EmptyState } from "@/components/ui";

import { PasswordFormSkeleton } from "./PasswordFormSkeleton";

const PasswordEntryFallback: React.FC<{
	isPending: boolean;
	error: Error | null;
	onRetry: () => void;
}> = ({ isPending, error, onRetry }) => {
	if (isPending) {
		return <PasswordFormSkeleton />;
	}

	if (error) {
		return (
			<QueryErrorState
				title="Could not load your vault"
				message={error.message}
				onRetry={onRetry}
			/>
		);
	}

	return (
		<EmptyState
			className="animate-reveal"
			icon={<KeyRound />}
			title="Password not found"
			description="It may have been deleted or moved to the trash."
			action={
				<Button asChild variant="outline">
					<Link to="/vault">Back to vault</Link>
				</Button>
			}
		/>
	);
};

export { PasswordEntryFallback };
