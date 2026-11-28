import {
	Navigate,
	Outlet,
	useLocation,
	useMatches,
} from "@tanstack/react-router";
import { secure } from "business-logic-secure";
import { useState } from "react";

import { useAutoLock } from "@/lib/useAutoLock";

import { UnlockScreen } from "./UnlockScreen";
import { VaultShell } from "./VaultShell";
import { VaultSplash } from "./VaultSplash";

const SPLIT_VIEW_ROUTE_ID = "/vault/";
const UnlockedVault: React.FC<{ autoLockMinutes: number }> = ({
	autoLockMinutes,
}) => {
	const { lock } = secure.vault.useVaultLock();
	const location = useLocation();
	const matches = useMatches();

	const lockAtRef = useAutoLock({ minutes: autoLockMinutes, onLock: lock });

	const isSplitView = matches.some(
		(match) => match.routeId === SPLIT_VIEW_ROUTE_ID,
	);

	return (
		<VaultShell
			lockAtRef={lockAtRef}
			location={location}
			isSplitView={isSplitView}
			contentKey={matches.at(-1)?.pathname}
		>
			<Outlet />
		</VaultShell>
	);
};

const VaultLayout: React.FC = () => {
	const { data: user, isPending } = secure.auth.useSession();
	const { isUnlocked } = secure.vault.useVaultLock();

	const [isLockScreenDismissed, setIsLockScreenDismissed] =
		useState(isUnlocked);

	if (!isUnlocked && isLockScreenDismissed) {
		setIsLockScreenDismissed(false);
	}

	if (isPending) {
		return <VaultSplash message="Checking your session" />;
	}

	if (!user) {
		return <Navigate to="/login" />;
	}

	return (
		<>
			{isUnlocked && (
				<UnlockedVault
					autoLockMinutes={user.settings.autoLockMinutes}
				/>
			)}

			{!isLockScreenDismissed && (
				<UnlockScreen
					email={user.email}
					isUnlocked={isUnlocked}
					onDismiss={() => setIsLockScreenDismissed(true)}
				/>
			)}
		</>
	);
};

export { VaultLayout };
