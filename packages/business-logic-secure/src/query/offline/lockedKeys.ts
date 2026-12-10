import { getVaultKeys } from "secure-service";

import {
	keepLegacyOfflineCopyOn,
	markLockedKeysSaved,
	markSavedCopyInUse,
	readMayHoldOfflineCopy,
	readOfflineCopyEnabled,
} from "../../offlineCopy";
import {
	deleteOfflineRecord,
	putOfflineRecord,
	readOfflineRecord,
} from "../../offlineStore";
import {
	fetchUnlessOffline,
	OFFLINE_COPY_KEYS,
} from "../../service/offlineCopy";
import {
	isLockedKeysOutdated,
	OFFLINE_REFRESH_MESSAGE,
	openOfflineKeys,
	readLockedKeys,
	sealOfflineKeys,
} from "../../service/offlineKeys";
import { evaluatePasskeyPrf } from "../../service/passkeyCeremony";
import { fromBase64Url, toBase64Url } from "../../service/passkeyGate";

const OFFLINE_SETUP_MESSAGE =
	"Connect to the internet to set up the offline copy.";

const dropLockedKeys = async () => {
	await deleteOfflineRecord(OFFLINE_COPY_KEYS.vaultKeys);
	markLockedKeysSaved(false);
};

const readSavedLockedKeys = async (userId: string) => {
	const saved = readLockedKeys({
		record: await readOfflineRecord(OFFLINE_COPY_KEYS.vaultKeys),
		userId,
	});

	if (saved.status === "stale") {
		await dropLockedKeys();
		keepLegacyOfflineCopyOn();

		return null;
	}

	markLockedKeysSaved(saved.status === "locked");

	return saved.status === "locked" ? saved.lockedKeys : null;
};

const dropOutdatedLockedKeys = async ({
	userId,
	keys,
}: {
	userId: string;
	keys: Awaited<ReturnType<typeof getVaultKeys>>;
}) => {
	const lockedKeys = await readSavedLockedKeys(userId);

	if (lockedKeys && (await isLockedKeysOutdated({ lockedKeys, keys }))) {
		await dropLockedKeys();
	}
};

const readOfflineLockedKeys = async ({
	userId,
	error,
}: {
	userId: string | null;
	error: unknown;
}) => {
	const lockedKeys =
		userId === null ? null : await readSavedLockedKeys(userId);

	if (lockedKeys) {
		return lockedKeys;
	}

	throw readOfflineCopyEnabled() ? new Error(OFFLINE_REFRESH_MESSAGE) : error;
};

const loadVaultKeys = async (userId: string | null) => {
	const latest = await fetchUnlessOffline(getVaultKeys);

	if (!latest.isOffline) {
		if (userId !== null && readMayHoldOfflineCopy()) {
			await dropOutdatedLockedKeys({ userId, keys: latest.response });
		}

		markSavedCopyInUse(false);

		return { ...latest.response, isSavedCopy: false as const };
	}

	const lockedKeys = await readOfflineLockedKeys({
		userId,
		error: latest.error,
	});

	markSavedCopyInUse(true);

	return { isSavedCopy: true as const, lockedKeys };
};

const lockOfflineKeys = async ({
	passkeys,
	userId,
	fetchKeys,
}: {
	passkeys: Parameters<typeof evaluatePasskeyPrf>[0]["passkeys"];
	userId: string;
	fetchKeys: () => ReturnType<typeof loadVaultKeys>;
}) => {
	const prfSalt = crypto.getRandomValues(new Uint8Array(32));
	const { credentialId, prfOutput } = await evaluatePasskeyPrf({
		passkeys,
		prfSalt,
	});
	const keys = await fetchKeys();

	if (keys.isSavedCopy) {
		throw new Error(OFFLINE_SETUP_MESSAGE);
	}

	await putOfflineRecord({
		key: OFFLINE_COPY_KEYS.vaultKeys,
		record: await sealOfflineKeys({
			prfOutput,
			prfSalt: toBase64Url(prfSalt),
			credentialId,
			userId,
			keys,
		}),
	});
	markLockedKeysSaved(true);
};

const openLockedKeys = async (
	lockedKeys: Awaited<ReturnType<typeof readOfflineLockedKeys>>,
) => {
	const { prfOutput } = await evaluatePasskeyPrf({
		passkeys: [{ credentialId: lockedKeys.credentialId }],
		prfSalt: fromBase64Url(lockedKeys.prfSalt),
	}).catch(() => {
		throw new Error("Confirm with your passkey to unlock offline.");
	});

	return openOfflineKeys({ prfOutput, lockedKeys });
};

export {
	loadVaultKeys,
	lockOfflineKeys,
	OFFLINE_SETUP_MESSAGE,
	openLockedKeys,
};
