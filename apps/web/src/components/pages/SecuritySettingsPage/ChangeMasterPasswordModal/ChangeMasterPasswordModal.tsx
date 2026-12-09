import {
	MIN_MASTER_PASSWORD_LENGTH,
	readMasterPasswordChangeError,
	readMasterPasswordError,
	secure,
} from "business-logic-secure";
import { TriangleAlert } from "lucide-react";
import { useState } from "react";

import { BreachCheckNote } from "@/components/shared/BreachCheckNote";
import { FormError } from "@/components/shared/FormError";
import { PasswordStrengthMeter } from "@/components/shared/PasswordStrengthMeter";
import { Button, Modal, PasswordInput, useToast } from "@/components/ui";

const ChangeMasterPasswordForm: React.FC<{
	isSignInPassword: boolean;
	onDone: () => void;
}> = ({ isSignInPassword, onDone }) => {
	const changeMasterPassword = secure.vault.useChangeMasterPassword();
	const { addToast } = useToast();

	const [currentPassword, setCurrentPassword] = useState("");
	const [nextPassword, setNextPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [validationError, setValidationError] = useState<string | null>(null);

	const { strength } = secure.vault.usePasswordStrength(nextPassword);

	const errorMessage = validationError ?? changeMasterPassword.error?.message;
	const stopsWorkingFor = isSignInPassword
		? "for unlocking your vault and for signing in"
		: "for unlocking your vault";

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		const error =
			readMasterPasswordChangeError({
				currentPassword,
				nextPassword,
				confirmation,
			}) ??
			(strength &&
				readMasterPasswordError({ password: nextPassword, strength }));

		setValidationError(error);

		if (error) {
			return;
		}

		changeMasterPassword.mutate(
			{ currentPassword, nextPassword },
			{
				onSettled: () => {
					setCurrentPassword("");
					setNextPassword("");
					setConfirmation("");
				},
				onSuccess: ({ revokedSessions }) => {
					addToast({
						type: "success",
						title: "Master password changed",
						message:
							revokedSessions > 0
								? `Signed out ${revokedSessions} other ${revokedSessions === 1 ? "device" : "devices"}.`
								: undefined,
					});
					onDone();
				},
			},
		);
	};

	return (
		<form className="space-y-5" onSubmit={handleSubmit}>
			<div className="flex gap-3 rounded-lg bg-warning-soft px-3.5 py-3 text-[13px] leading-relaxed text-warning">
				<TriangleAlert className="mt-0.5 size-4 shrink-0" />
				<p>
					The old password stops working immediately {stopsWorkingFor}
					, and your other devices are signed out. Backups you
					exported earlier still open with the password they were made
					with. Nobody can recover the new one if you forget it, not
					even us.
				</p>
			</div>

			<FormError message={errorMessage} />

			<PasswordInput
				label="Current master password"
				autoComplete="current-password"
				disabled={changeMasterPassword.isPending}
				value={currentPassword}
				onChange={(event) => setCurrentPassword(event.target.value)}
			/>
			<PasswordInput
				label="New master password"
				autoComplete="new-password"
				placeholder={`At least ${MIN_MASTER_PASSWORD_LENGTH} characters`}
				disabled={changeMasterPassword.isPending}
				value={nextPassword}
				onChange={(event) => setNextPassword(event.target.value)}
			/>
			<PasswordStrengthMeter password={nextPassword} isAlwaysVisible />
			<PasswordInput
				label="Confirm new master password"
				autoComplete="new-password"
				disabled={changeMasterPassword.isPending}
				value={confirmation}
				onChange={(event) => setConfirmation(event.target.value)}
			/>

			<BreachCheckNote />

			<div className="flex justify-end gap-2 pt-1">
				<Button
					type="button"
					variant="ghost"
					disabled={changeMasterPassword.isPending}
					onClick={onDone}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					isLoading={changeMasterPassword.isPending}
				>
					Check & change password
				</Button>
			</div>
		</form>
	);
};

const ChangeMasterPasswordModal: React.FC<{
	isOpen: boolean;
	isSignInPassword: boolean;
	onClose: () => void;
}> = ({ isOpen, isSignInPassword, onClose }) => {
	return (
		<Modal
			isOpen={isOpen}
			title="Change master password"
			description="Your vault gets a brand-new key, and every entry is re-encrypted with it in the background. Your entries stay encrypted the whole time."
			onClose={onClose}
		>
			<ChangeMasterPasswordForm
				isSignInPassword={isSignInPassword}
				onDone={onClose}
			/>
		</Modal>
	);
};

export { ChangeMasterPasswordModal };
