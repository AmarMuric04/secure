import {
	areChecksMet,
	readMasterPasswordChecks,
	secure,
} from "business-logic-secure";
import { useEffect, useState } from "react";

import { BreachCheckNote } from "@/components/shared/BreachCheckNote";
import { FieldChecklist } from "@/components/shared/FieldChecklist";
import { MasterPasswordField } from "@/components/shared/MasterPasswordField";
import { PasswordStrengthMeter } from "@/components/shared/PasswordStrengthMeter";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { cn } from "@/lib/utils";

import { UnlockFormSkeleton } from "./UnlockFormSkeleton";
import { UnlockHeading } from "./UnlockHeading";

const UnlockForm: React.FC<{
	account: { email: string; name: string | null; isSetup: boolean } | null;
	isUnlocked: boolean;
	isRevealed: boolean;
	loadError: { message: string | undefined; onRetry: () => void } | null;
	onProgressChange: (progress: { length: number; isError: boolean }) => void;
	onOpened: () => void;
}> = ({
	account,
	isUnlocked,
	isRevealed,
	loadError,
	onProgressChange,
	onOpened,
}) => {
	const unlockVault = secure.vault.useUnlockVault();
	const createMasterPassword = secure.vault.useCreateMasterPassword();

	const [password, setPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [errorMessage, setErrorMessage] = useState<string | null>(null);
	const [isCapsLockOn, setIsCapsLockOn] = useState(false);

	const { strength } = secure.vault.usePasswordStrength(
		account?.isSetup ? password : "",
	);

	const isSetup = !!account?.isSetup;
	const mutation = isSetup ? createMasterPassword : unlockVault;
	const checks = readMasterPasswordChecks({
		password,
		confirmation,
		strength,
	});
	const isReady = isSetup ? areChecksMet(checks) : password.length > 0;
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
		onProgressChange({ length: value.length, isError: false });
	};

	const handleConfirmationChange = (value: string) => {
		setConfirmation(value);
		setErrorMessage(null);
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isReady || mutation.isPending || isUnlocked) {
			return;
		}

		mutation.mutate(password, {
			onError: (error) => {
				setErrorMessage(error.message);
				onProgressChange({ length: password.length, isError: true });
			},
		});
	};

	return (
		<form className="flex w-full flex-col" onSubmit={handleSubmit}>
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
						"flex w-full flex-col",
						isRevealed && "animate-reveal",
					)}
				>
					<UnlockHeading
						isSetup={isSetup}
						email={account.email}
						name={account.name}
					/>

					<div className="mt-8 flex w-full flex-col gap-3">
						<MasterPasswordField
							value={password}
							label="Master password"
							autoComplete={
								isSetup ? "new-password" : "current-password"
							}
							isInvalid={!!errorMessage}
							isDisabled={mutation.isPending || isUnlocked}
							autoFocus
							isSelectedOnInvalid
							submit={
								isSetup
									? undefined
									: {
											label: "Unlock",
											isReady,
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
									label: "Check & create master password",
									isReady,
									isBusy: mutation.isPending,
									isDone: isUnlocked,
								}}
								onChange={handleConfirmationChange}
								onCapsLockChange={setIsCapsLockOn}
							/>
						)}

						{isSetup && (
							<PasswordStrengthMeter
								password={password}
								isAlwaysVisible
							/>
						)}

						{isSetup && <FieldChecklist checks={checks} />}
					</div>

					<p
						key={errorMessage ?? hint}
						aria-live="polite"
						className={cn(
							"mt-3 min-h-10 text-sm motion-safe:animate-[hint-in_0.25s_var(--ease-out-quint)]",
							errorMessage ? "text-destructive" : "text-subtle",
						)}
					>
						{errorMessage ?? hint}
					</p>

					{isSetup && (
						<div className="mt-2 flex flex-col gap-2">
							<BreachCheckNote />
							<p className="text-xs text-subtle">
								We never see your master password. If you forget
								it, your stored passwords cannot be recovered.
							</p>
						</div>
					)}
				</div>
			)}
		</form>
	);
};

export { UnlockForm };
