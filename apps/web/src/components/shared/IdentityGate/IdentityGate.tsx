import { secure } from "business-logic-secure";
import { useState } from "react";

import { ConfirmIdentityModal } from "./ConfirmIdentityModal";
import { IdentityGateContext } from "./identityGateContext";

const PASSKEY_FAILED = "The passkey prompt failed. Try again.";

const IdentityGateProvider: React.FC<{ children: React.ReactNode }> = ({
	children,
}) => {
	const gate = secure.vault.usePasskeyGate();

	const [request, setRequest] = useState<{
		passkeyError: string | null;
		resolve: (isConfirmed: boolean) => void;
	} | null>(null);

	const tryPasskey = async () => {
		try {
			await gate.confirm();

			return null;
		} catch (error) {
			return error instanceof Error ? error.message : PASSKEY_FAILED;
		}
	};

	const confirmAccess = async (entry?: { requiresPasskey: boolean }) => {
		if (!gate.needsConfirmation(entry)) {
			return true;
		}

		const passkeyError = gate.hasPasskey ? await tryPasskey() : null;

		if (gate.hasPasskey && passkeyError === null) {
			return true;
		}

		return new Promise<boolean>((resolve) => {
			setRequest({ passkeyError, resolve });
		});
	};

	const handleSettle = (isConfirmed: boolean) => {
		request?.resolve(isConfirmed);
		setRequest(null);
	};

	return (
		<IdentityGateContext value={confirmAccess}>
			{children}

			<ConfirmIdentityModal
				request={request}
				hasPasskey={gate.hasPasskey}
				onRetryPasskey={tryPasskey}
				onSettle={handleSettle}
			/>
		</IdentityGateContext>
	);
};

export { IdentityGateProvider };
