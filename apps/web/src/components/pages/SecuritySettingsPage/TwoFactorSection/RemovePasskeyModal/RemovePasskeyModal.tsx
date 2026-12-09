import { secure } from "business-logic-secure";
import { useState } from "react";

import { FormError } from "@/components/shared/FormError";
import { Button, Modal, PasswordInput } from "@/components/ui";

const RemovePasskeyForm: React.FC<{ id: string; onDone: () => void }> = ({
	id,
	onDone,
}) => {
	const removePasskey = secure.user.useRemovePasskey();

	const [password, setPassword] = useState("");

	const handlePasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setPassword(event.target.value);
		removePasskey.reset();
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!password) {
			return;
		}

		removePasskey.mutate({ id, password }, { onSuccess: onDone });
	};

	return (
		<form className="space-y-5" onSubmit={handleSubmit}>
			<PasswordInput
				label="Master password"
				autoComplete="current-password"
				placeholder="Enter your master password"
				required
				disabled={removePasskey.isPending}
				value={password}
				onChange={handlePasswordChange}
			/>

			<FormError message={removePasskey.error?.message} />

			<div className="flex justify-end gap-2">
				<Button
					type="button"
					variant="ghost"
					disabled={removePasskey.isPending}
					onClick={onDone}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					variant="destructive"
					disabled={!password}
					isLoading={removePasskey.isPending}
				>
					Remove
				</Button>
			</div>
		</form>
	);
};

const DESCRIPTIONS = {
	lastFactor:
		"It's your only second step. Two-factor turns off and your backup codes stop working.",
	other: "You won't be able to confirm sign-ins with it any more.",
};

const RemovePasskeyModal: React.FC<{
	passkey: { id: string; name: string } | null;
	removal: "lastFactor" | "other";
	onClose: () => void;
}> = ({ passkey, removal, onClose }) => {
	return (
		<Modal
			isOpen={passkey !== null}
			title={`Remove ${passkey?.name ?? "passkey"}`}
			description={DESCRIPTIONS[removal]}
			onClose={onClose}
		>
			{passkey && <RemovePasskeyForm id={passkey.id} onDone={onClose} />}
		</Modal>
	);
};

export { RemovePasskeyModal };
