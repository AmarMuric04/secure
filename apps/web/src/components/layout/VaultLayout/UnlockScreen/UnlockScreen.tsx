import { secure } from "business-logic-secure";
import { useState } from "react";

import { UnsyncedChangesDialog } from "@/components/shared/UnsyncedChangesDialog";
import { VaultMark } from "@/components/shared/VaultMark";
import { cn } from "@/lib/utils";

import { UnlockBackdrop } from "./UnlockBackdrop";
import { UnlockForm } from "./UnlockForm";

const FADE_DELAY = 450;
const DISMISS_DELAY = 950;

const UnlockScreen: React.FC<{
	isUnlocked: boolean;
	onDismiss: () => void;
}> = ({ isUnlocked, onDismiss }) => {
	const session = secure.auth.useSession();
	const vaultKeys = secure.vault.useVaultKeys({ enabled: !!session.data });
	const logout = secure.auth.useLogout();
	const { pendingCount } = secure.app.useOutbox();

	const email = session.data?.email ?? null;
	const failedQuery = [session, vaultKeys].find(
		(query) => query.isError && !query.data,
	);
	const account =
		email && vaultKeys.data
			? {
					email,
					isSetup:
						!vaultKeys.data.isSavedCopy &&
						vaultKeys.data.salt === null,
				}
			: null;

	const [isFading, setIsFading] = useState(false);
	const [isPendingOnMount] = useState(!account && !failedQuery);
	const [isConfirmingSignOut, setIsConfirmingSignOut] = useState(false);

	const handleSignOut = () => {
		if (pendingCount > 0) {
			setIsConfirmingSignOut(true);

			return;
		}

		logout.mutate();
	};

	const handleOpened = () => {
		window.setTimeout(() => setIsFading(true), FADE_DELAY);
		window.setTimeout(onDismiss, DISMISS_DELAY);
	};

	return (
		<div
			className={cn(
				"fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background px-5 transition-opacity duration-500 ease-out",
				isFading && "pointer-events-none opacity-0",
			)}
		>
			<UnlockBackdrop isOpen={isUnlocked} />

			<div
				className={cn(
					"absolute top-5 left-5 flex items-center gap-2.5 text-[15px] font-semibold tracking-tight sm:left-8",
					isPendingOnMount && "animate-pending",
				)}
			>
				<VaultMark size="sm" />
				Sealed
			</div>

			<div
				className={cn(
					"relative mx-auto flex w-full max-w-100 flex-col items-center pt-[max(6rem,calc(50svh-15rem))] text-center",
					isPendingOnMount
						? "animate-pending"
						: "motion-safe:animate-[rise-in_0.45s_var(--ease-out-quint)]",
				)}
			>
				<UnlockForm
					account={account}
					isUnlocked={isUnlocked}
					isRevealed={isPendingOnMount}
					loadError={
						failedQuery
							? {
									message: failedQuery.error?.message,
									onRetry: () => void failedQuery.refetch(),
								}
							: null
					}
					onOpened={handleOpened}
				/>

				{failedQuery && email && (
					<button
						type="button"
						className="mt-3 text-sm text-muted-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
						onClick={handleSignOut}
					>
						Sign out
					</button>
				)}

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

			<p
				className={cn(
					"pointer-events-none mt-auto pt-12 pb-6 text-center text-sm text-subtle",
					isPendingOnMount && "animate-pending",
				)}
			>
				Your master password never leaves this device.
			</p>
		</div>
	);
};

export { UnlockScreen };
