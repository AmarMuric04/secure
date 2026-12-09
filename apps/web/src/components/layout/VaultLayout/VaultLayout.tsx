import {
	Navigate,
	Outlet,
	useLocation,
	useMatches,
} from "@tanstack/react-router";
import { secure } from "business-logic-secure";
import { useEffect, useState } from "react";

import { IdentityGateProvider } from "@/components/shared/IdentityGate";
import { useAutoLock } from "@/lib/useAutoLock";
import { clearCopiedSecret } from "@/lib/useCopySecret";

import { UnlockScreen } from "./UnlockScreen";
import { VaultShell } from "./VaultShell";

const SPLIT_VIEW_ROUTE_ID = "/vault/";
const UnlockedVault: React.FC<{ autoLockMinutes: number }> = ({
	autoLockMinutes,
}) => {
	const { lock } = secure.vault.useVaultLock();
	secure.vault.useFormatUpgrade();
	const location = useLocation();
	const matches = useMatches();

	const lockAtRef = useAutoLock({ minutes: autoLockMinutes, onLock: lock });

	const isSplitView = matches.some(
		(match) => match.routeId === SPLIT_VIEW_ROUTE_ID,
	);

	return (
		<IdentityGateProvider>
			<VaultShell
				lockAtRef={lockAtRef}
				location={location}
				isSplitView={isSplitView}
				contentKey={matches.at(-1)?.pathname}
			>
				<Outlet />
			</VaultShell>
		</IdentityGateProvider>
	);
};

const VaultLayout: React.FC = () => {
	const { data: user } = secure.auth.useSession();
	const { isUnlocked } = secure.vault.useVaultLock();
	secure.vault.useVaultGuards();

	const [isLockScreenDismissed, setIsLockScreenDismissed] =
		useState(isUnlocked);

	if (!isUnlocked && isLockScreenDismissed) {
		setIsLockScreenDismissed(false);
	}

	useEffect(() => {
		if (!isUnlocked) {
			clearCopiedSecret();
		}
	}, [isUnlocked]);

	if (user === null) {
		return <Navigate to="/login" />;
	}

	return (
		<>
			{isUnlocked && user && (
				<UnlockedVault
					autoLockMinutes={user.settings.autoLockMinutes}
				/>
			)}

			{!isLockScreenDismissed && (
				<UnlockScreen
					isUnlocked={isUnlocked}
					onDismiss={() => setIsLockScreenDismissed(true)}
				/>
			)}
		</>
	);
};

export { VaultLayout };
