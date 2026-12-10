import { secure } from "business-logic-secure";
import { useState } from "react";

import { UnsyncedChangesDialog } from "@/components/shared/UnsyncedChangesDialog";

const AccountChip: React.FC<{ email: string }> = ({ email }) => {
	const logout = secure.auth.useLogout();
	const { pendingCount } = secure.app.useOutbox();

	const [isConfirmingSignOut, setIsConfirmingSignOut] = useState(false);

	const handleSignOut = () => {
		if (pendingCount > 0) {
			setIsConfirmingSignOut(true);

			return;
		}

		logout.mutate();
	};

	return (
		<div className="mt-6 inline-flex h-9 max-w-full items-center gap-2.5 rounded-full bg-card pr-4 pl-1.5 text-sm shadow-panel">
			<span
				aria-hidden="true"
				className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary uppercase"
			>
				{email.charAt(0)}
			</span>

			<span className="min-w-0 truncate font-medium">{email}</span>

			<span
				aria-hidden="true"
				className="size-0.75 shrink-0 rounded-full bg-subtle"
			/>

			<button
				type="button"
				disabled={logout.isPending}
				className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
				onClick={handleSignOut}
			>
				Not you?
			</button>

			{isConfirmingSignOut && (
				<UnsyncedChangesDialog
					pendingCount={pendingCount}
					confirmText="Sign out"
					isLoading={logout.isPending}
					onClose={() => setIsConfirmingSignOut(false)}
					onConfirm={() => logout.mutate()}
				/>
			)}
		</div>
	);
};

export { AccountChip };
