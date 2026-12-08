import { readDeviceLabel, readErrorCause, secure } from "business-logic-secure";
import { useState } from "react";

import { FormError } from "@/components/shared/FormError";
import { Button, Input, Modal, PasswordInput } from "@/components/ui";

const AddPasskeyForm: React.FC<{
	onCancel: () => void;
	onAdded: (backupCodes: string[]) => void;
}> = ({ onCancel, onAdded }) => {
	const preparePasskey = secure.user.usePreparePasskey();
	const addPasskey = secure.user.useAddPasskey();

	const [name, setName] = useState(() =>
		readDeviceLabel(navigator.userAgent),
	);
	const [password, setPassword] = useState("");

	const options = preparePasskey.data?.options;
	const isBusy = preparePasskey.isPending || addPasskey.isPending;

	const handleConfirm = (event: React.FormEvent) => {
		event.preventDefault();
		addPasskey.reset();
		preparePasskey.mutate(password, { onSettled: () => setPassword("") });
	};

	const handleAddError = (error: Error) => {
		if (readErrorCause(error)?.status !== 0) {
			preparePasskey.reset();
		}
	};

	const handleCreate = () => {
		if (!options) {
			return;
		}

		addPasskey.mutate(
			{ name: name.trim(), options },
			{
				onError: handleAddError,
				onSuccess: ({ backupCodes }) => onAdded(backupCodes),
			},
		);
	};

	const errorMessage =
		addPasskey.error?.message ?? preparePasskey.error?.message;

	if (options) {
		return (
			<div className="space-y-5">
				<FormError message={errorMessage} />

				<p className="text-sm text-muted-foreground">
					Your browser will ask where to save the passkey. Pick this
					device, your phone or a security key.
				</p>

				<div className="flex justify-end gap-2 pt-1">
					<Button
						type="button"
						variant="ghost"
						disabled={isBusy}
						onClick={onCancel}
					>
						Cancel
					</Button>
					<Button
						isLoading={addPasskey.isPending}
						onClick={handleCreate}
					>
						Create passkey
					</Button>
				</div>
			</div>
		);
	}

	return (
		<form className="space-y-5" onSubmit={handleConfirm}>
			<FormError message={errorMessage} />

			<Input
				label="Name"
				placeholder="Work laptop"
				maxLength={60}
				required
				disabled={isBusy}
				value={name}
				onChange={(event) => setName(event.target.value)}
			/>

			<PasswordInput
				label="Master password"
				autoComplete="current-password"
				placeholder="Enter your master password"
				required
				disabled={isBusy}
				value={password}
				onChange={(event) => setPassword(event.target.value)}
			/>

			<div className="flex justify-end gap-2 pt-1">
				<Button
					type="button"
					variant="ghost"
					disabled={isBusy}
					onClick={onCancel}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					disabled={!name.trim() || !password}
					isLoading={preparePasskey.isPending}
				>
					Continue
				</Button>
			</div>
		</form>
	);
};

const AddPasskeyModal: React.FC<{
	isOpen: boolean;
	onClose: () => void;
	onAdded: (backupCodes: string[]) => void;
}> = ({ isOpen, onClose, onAdded }) => {
	return (
		<Modal
			isOpen={isOpen}
			title="Add a passkey"
			description="Confirm it's you, then create the passkey with your device"
			onClose={onClose}
		>
			<AddPasskeyForm onCancel={onClose} onAdded={onAdded} />
		</Modal>
	);
};

export { AddPasskeyModal };
