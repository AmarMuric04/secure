import { secure } from "business-logic-secure";
import { Fingerprint } from "lucide-react";
import { useState } from "react";

import { FormError } from "@/components/shared/FormError";
import { Button, Modal, PasswordInput } from "@/components/ui";

const ConfirmIdentityForm: React.FC<{
	hasPasskey: boolean;
	passkeyError: string | null;
	onRetryPasskey: () => Promise<string | null>;
	onSettle: (isConfirmed: boolean) => void;
}> = ({ hasPasskey, passkeyError, onRetryPasskey, onSettle }) => {
	const confirmPassword = secure.user.useConfirmMasterPassword();

	const [password, setPassword] = useState("");
	const [passkeyMessage, setPasskeyMessage] = useState(passkeyError);
	const [isTryingPasskey, setIsTryingPasskey] = useState(false);

	const isBusy = isTryingPasskey || confirmPassword.isPending;

	const handlePasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setPassword(event.target.value);
		setPasskeyMessage(null);
		confirmPassword.reset();
	};

	const handleRetryPasskey = async () => {
		setIsTryingPasskey(true);
		confirmPassword.reset();

		const message = await onRetryPasskey();

		setIsTryingPasskey(false);

		if (message === null) {
			onSettle(true);

			return;
		}

		setPasskeyMessage(message);
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!password) {
			return;
		}

		confirmPassword.mutate(password, { onSuccess: () => onSettle(true) });
	};

	return (
		<form className="space-y-5" onSubmit={handleSubmit}>
			{hasPasskey && (
				<Button
					type="button"
					variant="outline"
					className="w-full"
					disabled={confirmPassword.isPending}
					isLoading={isTryingPasskey}
					onClick={() => void handleRetryPasskey()}
				>
					<Fingerprint />
					Use your passkey
				</Button>
			)}

			<PasswordInput
				label="Master password"
				autoComplete="current-password"
				placeholder="Enter your master password"
				autoFocus={!hasPasskey}
				disabled={isBusy}
				value={password}
				onChange={handlePasswordChange}
			/>

			<FormError
				message={confirmPassword.error?.message ?? passkeyMessage}
			/>

			<div className="flex justify-end gap-2">
				<Button
					type="button"
					variant="ghost"
					disabled={isBusy}
					onClick={() => onSettle(false)}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					disabled={!password || isTryingPasskey}
					isLoading={confirmPassword.isPending}
				>
					Confirm
				</Button>
			</div>
		</form>
	);
};

const ConfirmIdentityModal: React.FC<{
	request: { passkeyError: string | null } | null;
	hasPasskey: boolean;
	onRetryPasskey: () => Promise<string | null>;
	onSettle: (isConfirmed: boolean) => void;
}> = ({ request, hasPasskey, onRetryPasskey, onSettle }) => {
	return (
		<Modal
			isOpen={request !== null}
			title="Confirm it’s you"
			description={
				hasPasskey
					? "Use your passkey, or your master password, to show or copy this."
					: "Enter your master password to show or copy this."
			}
			onClose={() => onSettle(false)}
		>
			{request && (
				<ConfirmIdentityForm
					hasPasskey={hasPasskey}
					passkeyError={request.passkeyError}
					onRetryPasskey={onRetryPasskey}
					onSettle={onSettle}
				/>
			)}
		</Modal>
	);
};

export { ConfirmIdentityModal };
