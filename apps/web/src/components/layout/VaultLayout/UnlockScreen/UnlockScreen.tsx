import { secure } from "business-logic-secure";
import { useState } from "react";

import { VaultMark } from "@/components/shared/VaultMark";
import { Wordmark } from "@/components/shared/Wordmark";
import { cn } from "@/lib/utils";

import { UnlockForm } from "./UnlockForm";
import { UnlockMosaic } from "./UnlockMosaic";

const FADE_DELAY = 650;
const DISMISS_DELAY = 1_150;

const UnlockScreen: React.FC<{
	isUnlocked: boolean;
	onDismiss: () => void;
}> = ({ isUnlocked, onDismiss }) => {
	const session = secure.auth.useSession();
	const vaultKeys = secure.vault.useVaultKeys({ enabled: !!session.data });
	const logout = secure.auth.useLogout();

	const email = session.data?.email ?? null;
	const failedQuery = [session, vaultKeys].find(
		(query) => query.isError && !query.data,
	);
	const account =
		email && vaultKeys.data
			? {
					email,
					name: session.data?.name ?? null,
					isSetup: vaultKeys.data.salt === null,
				}
			: null;

	const [isFading, setIsFading] = useState(false);
	const [isPendingOnMount] = useState(!account && !failedQuery);
	const [progress, setProgress] = useState({ length: 0, isError: false });

	const mosaicStatus = progress.isError || failedQuery ? "error" : "idle";

	const handleOpened = () => {
		window.setTimeout(() => setIsFading(true), FADE_DELAY);
		window.setTimeout(onDismiss, DISMISS_DELAY);
	};

	return (
		<div
			className={cn(
				"fixed inset-0 z-50 overflow-y-auto bg-background transition-opacity duration-500 ease-out",
				isFading && "pointer-events-none opacity-0",
			)}
		>
			<div className="flex min-h-svh flex-col lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
				<UnlockMosaic
					length={progress.length}
					status={isUnlocked ? "open" : mosaicStatus}
					className="order-2 mx-3 mt-5 h-36 shrink-0 rounded-[1.75rem] sm:h-52 lg:order-last lg:m-3 lg:h-auto"
				/>

				<div className="contents lg:flex lg:flex-col lg:px-16 lg:pt-10 lg:pb-8 xl:px-24">
					<div
						className={cn(
							"order-1 flex items-center gap-3 px-6 pt-6 sm:px-12 lg:px-0 lg:pt-0",
							isPendingOnMount && "animate-pending",
						)}
					>
						<VaultMark size="sm" />
						<Wordmark />
					</div>

					<div
						className={cn(
							"order-3 flex w-full max-w-[29rem] flex-1 flex-col justify-center px-6 py-12 sm:px-12 lg:max-w-[26rem] lg:px-0",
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
											onRetry: () =>
												void failedQuery.refetch(),
										}
									: null
							}
							onProgressChange={setProgress}
							onOpened={handleOpened}
						/>

						{failedQuery && email && (
							<button
								type="button"
								className="mt-3 self-start text-sm text-muted-foreground underline decoration-foreground/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
								onClick={() => logout.mutate()}
							>
								Sign out
							</button>
						)}
					</div>

					<p
						className={cn(
							"order-4 px-6 pb-8 text-sm text-subtle sm:px-12 lg:px-0 lg:pb-0",
							isPendingOnMount && "animate-pending",
						)}
					>
						Your master password never leaves this device.
					</p>
				</div>
			</div>
		</div>
	);
};

export { UnlockScreen };
