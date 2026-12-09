import {
	areChecksMet,
	MIN_MASTER_PASSWORD_LENGTH,
	readMasterPasswordChecks,
	secure,
} from "business-logic-secure";
import { useState } from "react";

import { FieldChecklist } from "@/components/shared/FieldChecklist";
import { FormError } from "@/components/shared/FormError";
import { PasswordStrengthMeter } from "@/components/shared/PasswordStrengthMeter";
import { Button, Modal, PasswordInput, useToast } from "@/components/ui";

import { ChangeMasterPasswordNotes } from "./ChangeMasterPasswordNotes";

const ChangeMasterPasswordForm: React.FC<{
	isSignInPassword: boolean;
	onDone: () => void;
}> = ({ isSignInPassword, onDone }) => {
	const changeMasterPassword = secure.vault.useChangeMasterPassword();
	const { addToast } = useToast();

	const [currentPassword, setCurrentPassword] = useState("");
	const [nextPassword, setNextPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");

	const { strength } = secure.vault.usePasswordStrength(nextPassword);

	const checks = readMasterPasswordChecks({
		password: nextPassword,
		confirmation,
		strength,
		currentPassword,
	});
	const isReady = !!currentPassword && areChecksMet(checks);

	const handleCurrentPasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setCurrentPassword(event.target.value);
		changeMasterPassword.reset();
	};

	const handleNextPasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setNextPassword(event.target.value);
		changeMasterPassword.reset();
	};

	const handleConfirmationChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setConfirmation(event.target.value);
		changeMasterPassword.reset();
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isReady) {
			return;
		}

		changeMasterPassword.mutate(
			{ currentPassword, nextPassword },
			{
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
		<div className="grid gap-6 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
			<ChangeMasterPasswordNotes isSignInPassword={isSignInPassword} />

			<form className="flex flex-col gap-4" onSubmit={handleSubmit}>
				<PasswordInput
					label="Current master password"
					autoComplete="current-password"
					disabled={changeMasterPassword.isPending}
					value={currentPassword}
					onChange={handleCurrentPasswordChange}
				/>
				<PasswordInput
					label="New master password"
					autoComplete="new-password"
					placeholder={`At least ${MIN_MASTER_PASSWORD_LENGTH} characters`}
					disabled={changeMasterPassword.isPending}
					value={nextPassword}
					onChange={handleNextPasswordChange}
				/>
				<PasswordStrengthMeter
					password={nextPassword}
					isAlwaysVisible
				/>
				<PasswordInput
					label="Confirm new master password"
					autoComplete="new-password"
					disabled={changeMasterPassword.isPending}
					value={confirmation}
					onChange={handleConfirmationChange}
				/>
				<FieldChecklist checks={checks} />

				<FormError message={changeMasterPassword.error?.message} />

				<div className="flex justify-end gap-2">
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
						disabled={!isReady}
						isLoading={changeMasterPassword.isPending}
					>
						Check & change password
					</Button>
				</div>
			</form>
		</div>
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
			size="2xl"
			title="Change master password"
			description="Your entries stay encrypted the whole time."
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
