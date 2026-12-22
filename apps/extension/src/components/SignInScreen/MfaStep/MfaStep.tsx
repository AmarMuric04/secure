import { secure } from "business-logic-secure";
import {
	CodeInput,
	FormError,
	PendingState,
	QueryErrorState,
} from "components-secure";
import { useState } from "react";
import { Button, Input, Skeleton } from "ui";

import { ScreenHeader } from "@/components/ScreenHeader";

import { PasskeyOnlyNotice } from "./PasskeyOnlyNotice";

const CODE_LENGTH = 6;

const DESCRIPTIONS = {
	totp: "Enter the 6-digit code from your authenticator app.",
	backup: "Enter one of the backup codes you saved.",
};

const MfaStep: React.FC<{ mfaToken: string; onCancel: () => void }> = ({
	mfaToken,
	onCancel,
}) => {
	const mfaOptions = secure.auth.useMfaOptions({ mfaToken });
	const verifyMfa = secure.auth.useVerifyMfa();

	const [chosenMethod, setChosenMethod] = useState<"totp" | "backup" | null>(
		null,
	);
	const [code, setCode] = useState("");

	const codeMethods = (mfaOptions.data?.methods ?? []).filter(
		(method) => method !== "passkey",
	);
	const method = chosenMethod ?? codeMethods[0];
	const otherMethod = codeMethods.find((candidate) => candidate !== method);

	const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
		event.preventDefault();

		if (method) {
			verifyMfa.mutate({ method, code, mfaToken });
		}
	};

	const handleSwitchMethod = () => {
		setChosenMethod(otherMethod ?? null);
		setCode("");
		verifyMfa.reset();
	};

	if (mfaOptions.isError) {
		return (
			<QueryErrorState
				title="Couldn't load sign-in options"
				message={mfaOptions.error.message}
				onRetry={() => void mfaOptions.refetch()}
			/>
		);
	}

	if (mfaOptions.isPending) {
		return (
			<PendingState
				label="Loading sign-in options"
				className="flex flex-1 flex-col"
			>
				<ScreenHeader />
				<div className="flex flex-1 flex-col justify-center gap-4 px-6">
					<Skeleton className="h-7 w-44 rounded-md" />
					<Skeleton className="h-5 w-full rounded-md" />
					<Skeleton className="h-12 w-full rounded-lg" />
				</div>
			</PendingState>
		);
	}

	if (!method) {
		return <PasskeyOnlyNotice onBack={onCancel} />;
	}

	return (
		<div className="flex flex-1 animate-reveal flex-col">
			<ScreenHeader />

			<form
				onSubmit={handleSubmit}
				className="flex flex-1 flex-col justify-center gap-4 px-6"
			>
				<div>
					<h1 className="text-lg font-medium tracking-[-0.02em]">
						Two-step verification
					</h1>
					<p className="mt-1 text-sm text-muted-foreground">
						{DESCRIPTIONS[method]}
					</p>
				</div>

				{method === "totp" ? (
					<CodeInput
						value={code}
						isDisabled={verifyMfa.isPending}
						onChange={setCode}
					/>
				) : (
					<Input
						label="Backup code"
						autoComplete="off"
						autoFocus
						value={code}
						onChange={(event) => setCode(event.target.value)}
					/>
				)}

				<FormError message={verifyMfa.error?.message} />

				<Button
					type="submit"
					size="lg"
					disabled={
						method === "totp" ? code.length < CODE_LENGTH : !code
					}
					isLoading={verifyMfa.isPending}
				>
					Verify
				</Button>

				<div className="flex justify-between text-sm">
					<Button variant="link" type="button" onClick={onCancel}>
						Back
					</Button>
					{otherMethod && (
						<Button
							variant="link"
							type="button"
							onClick={handleSwitchMethod}
						>
							{otherMethod === "backup"
								? "Use a backup code"
								: "Use your authenticator app"}
						</Button>
					)}
				</div>
			</form>
		</div>
	);
};

export { MfaStep };
