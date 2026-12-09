import { secure } from "business-logic-secure";
import { useState } from "react";

import { CodeInput } from "@/components/shared/CodeInput";
import { FormError } from "@/components/shared/FormError";
import { Button, Modal, PasswordInput } from "@/components/ui";

const DisableMfaForm: React.FC<{ onDone: () => void }> = ({ onDone }) => {
	const disableMfa = secure.user.useDisableMfa();

	const [password, setPassword] = useState("");
	const [code, setCode] = useState("");

	const isReady = !!password && code.length === 6;

	const handlePasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setPassword(event.target.value);
		disableMfa.reset();
	};

	const handleCodeChange = (value: string) => {
		setCode(value);
		disableMfa.reset();
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isReady) {
			return;
		}

		disableMfa.mutate({ password, code }, { onSuccess: onDone });
	};

	return (
		<form className="space-y-5" onSubmit={handleSubmit}>
			<PasswordInput
				label="Master password"
				autoComplete="current-password"
				placeholder="Enter your master password"
				required
				disabled={disableMfa.isPending}
				value={password}
				onChange={handlePasswordChange}
			/>

			<div className="space-y-2">
				<p className="text-sm font-medium text-foreground">
					Code from your authenticator app
				</p>
				<CodeInput
					value={code}
					isDisabled={disableMfa.isPending}
					onChange={handleCodeChange}
				/>
			</div>

			<FormError message={disableMfa.error?.message} />

			<div className="flex justify-end gap-2">
				<Button
					type="button"
					variant="ghost"
					disabled={disableMfa.isPending}
					onClick={onDone}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					variant="destructive"
					disabled={!isReady}
					isLoading={disableMfa.isPending}
				>
					Turn off
				</Button>
			</div>
		</form>
	);
};

const DisableMfaModal: React.FC<{
	isOpen: boolean;
	hasPasskey: boolean;
	onClose: () => void;
}> = ({ isOpen, hasPasskey, onClose }) => {
	return (
		<Modal
			isOpen={isOpen}
			title="Turn off the authenticator app"
			description={
				hasPasskey
					? "Confirm it's you. Your passkeys and backup codes keep working."
					: "Confirm it's you. Two-factor turns off and your backup codes stop working."
			}
			onClose={onClose}
		>
			<DisableMfaForm onDone={onClose} />
		</Modal>
	);
};

export { DisableMfaModal };
