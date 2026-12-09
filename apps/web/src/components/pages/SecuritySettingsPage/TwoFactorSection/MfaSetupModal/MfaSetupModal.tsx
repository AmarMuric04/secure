import { secure } from "business-logic-secure";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";

import { CodeInput } from "@/components/shared/CodeInput";
import { CopyButton } from "@/components/shared/CopyButton";
import { FormError } from "@/components/shared/FormError";
import { PendingState } from "@/components/shared/PendingState";
import { Button, Modal, PasswordInput, Skeleton } from "@/components/ui";

const MfaSetupForm: React.FC<{
	onCancel: () => void;
	onEnabled: (backupCodes: string[]) => void;
}> = ({ onCancel, onEnabled }) => {
	const mfaSetup = secure.user.useMfaSetup({ enabled: true });
	const enableMfa = secure.user.useEnableMfa();

	const [password, setPassword] = useState("");
	const [code, setCode] = useState("");

	const isReady = !!mfaSetup.data && !!password && code.length === 6;

	const handlePasswordChange = (
		event: React.ChangeEvent<HTMLInputElement>,
	) => {
		setPassword(event.target.value);
		enableMfa.reset();
	};

	const handleCodeChange = (value: string) => {
		setCode(value);
		enableMfa.reset();
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isReady || !mfaSetup.data) {
			return;
		}

		enableMfa.mutate(
			{ secret: mfaSetup.data.secret, code, password },
			{ onSuccess: ({ backupCodes }) => onEnabled(backupCodes) },
		);
	};

	if (mfaSetup.isError) {
		return (
			<div className="space-y-4">
				<FormError message={mfaSetup.error.message} />
				<div className="flex justify-end gap-2">
					<Button type="button" variant="ghost" onClick={onCancel}>
						Cancel
					</Button>
					<Button type="button" onClick={() => mfaSetup.refetch()}>
						Try again
					</Button>
				</div>
			</div>
		);
	}

	return (
		<form className="space-y-5" onSubmit={handleSubmit}>
			<div className="flex flex-col items-center gap-4 rounded-xl bg-muted p-5 ring-1 ring-border">
				{mfaSetup.data ? (
					<div className="animate-reveal rounded-lg bg-white p-3 ring-1 ring-border">
						<QRCodeSVG
							value={mfaSetup.data.otpauthUrl}
							size={168}
							level="M"
						/>
					</div>
				) : (
					<PendingState label="Preparing QR code">
						<Skeleton className="size-48 rounded-lg" />
					</PendingState>
				)}
				<p className="text-center text-[13px] text-muted-foreground">
					Scan with Google Authenticator, Authy or a similar app
				</p>
			</div>

			<div>
				<p className="mb-1.5 text-[13px] text-muted-foreground">
					Cannot scan? Enter this key instead
				</p>
				<div className="flex items-center gap-1 rounded-lg bg-card py-1 pr-1 pl-3 ring-1 ring-input ring-inset">
					{mfaSetup.data ? (
						<code className="min-w-0 flex-1 animate-reveal font-mono text-[13px] break-all">
							{mfaSetup.data.secret}
						</code>
					) : (
						<PendingState
							label="Preparing setup key"
							className="flex h-[1lh] min-w-0 flex-1 items-center text-[13px]"
						>
							<Skeleton className="h-3 w-62 max-w-full" />
						</PendingState>
					)}
					<CopyButton
						value={mfaSetup.data?.secret ?? ""}
						label="Secret"
						disabled={!mfaSetup.data}
					/>
				</div>
			</div>

			<PasswordInput
				label="Master password"
				autoComplete="current-password"
				placeholder="Enter your master password"
				required
				disabled={enableMfa.isPending}
				value={password}
				onChange={handlePasswordChange}
			/>

			<div className="space-y-2">
				<p className="text-sm font-medium text-foreground">
					Then enter the 6-digit code it shows
				</p>
				<CodeInput
					value={code}
					isDisabled={enableMfa.isPending}
					onChange={handleCodeChange}
				/>
			</div>

			<FormError message={enableMfa.error?.message} />

			<div className="flex justify-end gap-2">
				<Button
					type="button"
					variant="ghost"
					disabled={enableMfa.isPending}
					onClick={onCancel}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					disabled={!isReady}
					isLoading={enableMfa.isPending}
				>
					Verify and turn on
				</Button>
			</div>
		</form>
	);
};

const MfaSetupModal: React.FC<{
	isOpen: boolean;
	onClose: () => void;
	onEnabled: (backupCodes: string[]) => void;
}> = ({ isOpen, onClose, onEnabled }) => {
	return (
		<Modal
			isOpen={isOpen}
			title="Set up an authenticator app"
			description="Add a code from your phone to every sign-in"
			onClose={onClose}
		>
			<MfaSetupForm onCancel={onClose} onEnabled={onEnabled} />
		</Modal>
	);
};

export { MfaSetupModal };
