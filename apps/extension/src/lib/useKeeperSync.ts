import { secure, watchVaultKeyring } from "business-logic-secure";
import { useEffect } from "react";

import { listenToKeeper, sendToKeeper } from "./keeperChannel";

const useKeeperSync = ({ autoLockMinutes }: { autoLockMinutes: number }) => {
	const { lock } = secure.vault.useVaultLock();

	useEffect(
		() =>
			watchVaultKeyring((keyring) => {
				if (!keyring) {
					sendToKeeper({ type: "forget" });

					return;
				}

				sendToKeeper({ type: "hold", keyring, autoLockMinutes });
			}),
		[autoLockMinutes],
	);

	useEffect(
		() =>
			listenToKeeper((message) => {
				if (message.type === "locked") {
					lock();
				}
			}),
		[lock],
	);
};

export { useKeeperSync };
