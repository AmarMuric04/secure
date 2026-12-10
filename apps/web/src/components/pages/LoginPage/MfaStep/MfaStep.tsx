import { useNavigate } from "@tanstack/react-router";
import { secure, signWithPasskey } from "business-logic-secure";
import { KeyRound } from "lucide-react";
import { useState } from "react";

import { AuthStep } from "@/components/shared/AuthStep";
import { FormError } from "@/components/shared/FormError";
import { PendingState } from "@/components/shared/PendingState";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { Button, Skeleton } from "@/components/ui";

import { MfaCodeForm } from "./MfaCodeForm";
import { MfaMethodLinks } from "./MfaMethodLinks";

const DESCRIPTIONS = {
	passkey:
		"Use your passkey: Face ID, Touch ID, Windows Hello, your phone or a security key.",
	totp: "Enter the 6-digit code from your authenticator app.",
	backup: "Enter one of the backup codes you saved.",
};

const MfaStep: React.FC<{ mfaToken?: string }> = ({ mfaToken }) => {
	const navigate = useNavigate();
	const mfaOptions = secure.auth.useMfaOptions({ mfaToken });
	const verifyMfa = secure.auth.useVerifyMfa();

	const [chosenMethod, setChosenMethod] = useState<
		"passkey" | "totp" | "backup" | null
	>(null);

	const methods = mfaOptions.data?.methods ?? [];
	const method = chosenMethod ?? methods[0] ?? "totp";
	const passkeyOptions = mfaOptions.data?.passkeyOptions;

	const handleVerified = () => {
		void navigate({ to: "/vault" });
	};

	const handlePasskey = () => {
		if (!passkeyOptions) {
			return;
		}

		verifyMfa.mutate(
			{
				method: "passkey",
				passkeyResponse: signWithPasskey(passkeyOptions),
				mfaToken,
			},
			{ onSuccess: handleVerified },
		);
	};

	const handleCode = (code: string) => {
		if (method === "passkey") {
			return;
		}

		verifyMfa.mutate(
			{ method, code, mfaToken },
			{ onSuccess: handleVerified },
		);
	};

	const handleMethodSelect = (next: "passkey" | "totp" | "backup") => {
		setChosenMethod(next);
		verifyMfa.reset();
	};

	if (mfaOptions.isError) {
		return (
			<QueryErrorState
				title="This sign-in can't continue"
				message={mfaOptions.error.message}
				onRetry={() => void mfaOptions.refetch()}
			/>
		);
	}

	return (
		<AuthStep
			title="Two-factor authentication"
			description={
				mfaOptions.isPending
					? "Confirm it's you to finish signing in."
					: DESCRIPTIONS[method]
			}
		>
			{mfaOptions.isPending && (
				<PendingState label="Loading sign-in options">
					<div className="flex flex-col gap-4">
						<div className="h-10" />
						<Skeleton className="h-11 w-full rounded-lg" />
					</div>
				</PendingState>
			)}

			{!mfaOptions.isPending && method === "passkey" && (
				<div className="flex animate-reveal flex-col gap-4">
					<FormError message={verifyMfa.error?.message} />
					<Button
						variant="ink"
						size="lg"
						className="h-11 w-full"
						disabled={!passkeyOptions}
						isLoading={verifyMfa.isPending}
						onClick={handlePasskey}
					>
						<KeyRound />
						Use your passkey
					</Button>
				</div>
			)}

			{!mfaOptions.isPending && method !== "passkey" && (
				<div className="animate-reveal">
					<MfaCodeForm
						key={method}
						method={method}
						isPending={verifyMfa.isPending}
						errorMessage={verifyMfa.error?.message}
						onCodeChange={verifyMfa.reset}
						onSubmit={handleCode}
					/>
				</div>
			)}

			<MfaMethodLinks
				methods={methods.filter((option) => option !== method)}
				onSelect={handleMethodSelect}
			/>
		</AuthStep>
	);
};

export { MfaStep };
