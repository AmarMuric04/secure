import { secure } from "business-logic-secure";
import { QueryErrorState } from "components-secure";
import { useEffect } from "react";

import { KeeperGate } from "@/components/KeeperGate";
import { SignInScreen } from "@/components/SignInScreen";
import { applyTheme } from "@/lib/applyTheme";
import { useKeeperSync } from "@/lib/useKeeperSync";

const DEFAULT_AUTO_LOCK_MINUTES = 15;

const PopupApp: React.FC = () => {
	const session = secure.auth.useSession();

	secure.vault.useVaultGuards();

	const settings = session.data?.settings;

	useKeeperSync({
		autoLockMinutes: settings?.autoLockMinutes ?? DEFAULT_AUTO_LOCK_MINUTES,
	});

	useEffect(() => {
		if (settings) {
			applyTheme(settings.theme);
		}
	}, [settings]);

	if (session.isError) {
		return (
			<QueryErrorState
				title="Couldn't reach Tessera"
				message={session.error.message}
				onRetry={() => void session.refetch()}
			/>
		);
	}

	if (session.isPending) {
		return null;
	}

	if (!session.data) {
		return <SignInScreen />;
	}

	return <KeeperGate />;
};

export { PopupApp };
