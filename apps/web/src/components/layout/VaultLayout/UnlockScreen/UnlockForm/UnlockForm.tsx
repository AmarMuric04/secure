import { secure } from "business-logic-secure";
import { useEffect, useState } from "react";

import { CombinationDial } from "@/components/shared/CombinationDial";
import { MasterPasswordField } from "@/components/shared/MasterPasswordField";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { cn } from "@/lib/utils";

import { UnlockFormSkeleton } from "./UnlockFormSkeleton";
import { UnlockHeading } from "./UnlockHeading";

const MIN_MASTER_PASSWORD_LENGTH = 12;

const readSetupError = ({
	password,
	confirmation,
}: {
	password: string;
	confirmation: string;
}) => {
	if (password.length < MIN_MASTER_PASSWORD_LENGTH) {
		return `Use at least ${MIN_MASTER_PASSWORD_LENGTH} characters`;
	}

	if (password !== confirmation) {
		return "Master passwords do not match";
	}

	return null;
};

const UnlockForm: React.FC<{
	account: { email: string; isSetup: boolean } | null;
	isUnlocked: boolean;
	isRevealed: boolean;
	loadError: { message: string | undefined; onRetry: () => void } | null;
	onOpened: () => void;
}> = ({ account, isUnlocked, isRevealed, loadError, onOpened }) => {
	const unlockVault = secure.vault.useUnlockVault();
	const createMasterPassword = secure.vault.useCreateMasterPassword();

	const [password, setPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [isCapsLockOn, setIsCapsLockOn] = useState(false);

	const isSetup = !!account?.isSetup;
	const mutation = isSetup ? createMasterPassword : unlockVault;
	const dialStatus = errorMessage || loadError ? "error" : "idle";
	const hint = isCapsLockOn ? "Caps Lock is on" : "";

	useEffect(() => {
		if (!isUnlocked) {
			return;
		}

		onOpened();
	}, [isUnlocked]);

	const handlePasswordChange = (value: string) => {
		setPassword(value);
		setErrorMessage(null);
	};

	const handleConfirmationChange = (value: string) => {
		setConfirmation(value);
		setErrorMessage(null);
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (mutation.isPending || isUnlocked) {
			return;
		}

		if (!password) {
			setErrorMessage("Enter your master password");

			return;
		}

		const setupError = isSetup
			? readSetupError({ password, confirmation })
			: null;

		if (setupError) {
			setErrorMessage(setupError);

			return;
		}

		mutation.mutate(password, {
			onError: (error) => {
				setErrorMessage(error.message);
				setPassword("");
			},
		});
	};

	return (
		<form
			className="flex w-full flex-col items-center"
			onSubmit={handleSubmit}
		>
			<div className="mb-9">
				<CombinationDial
					length={password.length}
					status={isUnlocked ? "open" : dialStatus}
				/>
			</div>

			{loadError && (
				<QueryErrorState
					title="Couldn't open your vault"
					message={loadError.message}
					onRetry={loadError.onRetry}
				/>
			)}

			{!loadError && !account && <UnlockFormSkeleton />}

			{!loadError && account && (
				<div
					className={cn(
						"flex w-full flex-col items-center",
						isRevealed && "animate-reveal",
					)}
				>
					<UnlockHeading isSetup={isSetup} email={account.email} />

					<div className="mt-7 flex w-full flex-col gap-3">
						<MasterPasswordField
							value={password}
							label="Master password"
							autoComplete={
								isSetup ? "new-password" : "current-password"
							}
							isInvalid={!!errorMessage}
							isDisabled={mutation.isPending || isUnlocked}
							autoFocus
							submit={
								isSetup
									? undefined
									: {
											isBusy: mutation.isPending,
											isDone: isUnlocked,
										}
							}
							onChange={handlePasswordChange}
							onCapsLockChange={setIsCapsLockOn}
						/>

						{isSetup && (
							<MasterPasswordField
								value={confirmation}
								label="Confirm master password"
								autoComplete="new-password"
								isInvalid={!!errorMessage}
								isDisabled={mutation.isPending || isUnlocked}
								submit={{
									isBusy: mutation.isPending,
									isDone: isUnlocked,
								}}
								onChange={handleConfirmationChange}
								onCapsLockChange={setIsCapsLockOn}
							/>
						)}
					</div>

					<p
						key={errorMessage ?? hint}
						aria-live="polite"
						className={cn(
							"mt-3 min-h-5 text-sm motion-safe:animate-[hint-in_0.25s_var(--ease-out-quint)]",
							errorMessage ? "text-destructive" : "text-subtle",
						)}
					>
						{errorMessage ?? hint}
					</p>

					{isSetup && (
						<p className="mt-2 text-xs text-subtle">
							We never see your master password. If you forget it,
							your stored passwords cannot be recovered.
						</p>
					)}
				</div>
			)}
		</form>
	);
};

export { UnlockForm };
