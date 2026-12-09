import { useMutation } from "@tanstack/react-query";
import { confirmMasterPassword } from "secure-service";

import { confirmWithPasskey } from "../../service/passkeyCeremony";
import {
	isConfirmationFresh,
	isPasskeyRequired,
} from "../../service/passkeyGate";
import { deriveAuthHash } from "../../service/vaultKeys";
import {
	markIdentityConfirmed,
	readIdentityConfirmedAt,
	useIsVaultUnlocked,
} from "../../vaultSession";
import { useSession } from "../auth/hooks";
import { useIsOffline } from "../offline/hooks";
import { usePasskeys } from "../user/hooks";

const usePasskeyGate = () => {
	const { data: user } = useSession();
	const isUnlocked = useIsVaultUnlocked();
	const isOffline = useIsOffline();
	const passkeys = usePasskeys({ enabled: isUnlocked && !isOffline });

	const ownPasskeys = passkeys.data ?? [];
	const requireForAll = user?.settings.requirePasskeyToReveal ?? false;
	const graceMinutes = user?.settings.passkeyGraceMinutes ?? 0;

	const isGuarded = (entry?: { requiresPasskey: boolean }) =>
		isPasskeyRequired({ requireForAll, entry });

	const needsConfirmation = (entry?: { requiresPasskey: boolean }) =>
		isGuarded(entry) &&
		!isConfirmationFresh({
			confirmedAt: readIdentityConfirmedAt(),
			graceMinutes,
			now: Date.now(),
		});

	const confirm = async () => {
		await confirmWithPasskey(ownPasskeys);
		markIdentityConfirmed();
	};

	return {
		hasPasskey: ownPasskeys.length > 0,
		isGuarded,
		needsConfirmation,
		confirm,
	};
};

const useConfirmMasterPassword = () =>
	useMutation({
		mutationFn: async (password: string) => {
			await confirmMasterPassword(await deriveAuthHash(password));
			markIdentityConfirmed();
		},
		gcTime: 0,
	});

export { useConfirmMasterPassword, usePasskeyGate };
