import {
	decryptEntry,
	deriveOfflineLockKey,
	encryptEntry,
	hashSha256,
	OFFLINE_LOCK_INFO,
} from "crypto-service";
import { type getVaultKeys, vaultKeysSchema } from "secure-service";
import { z } from "zod";

const OFFLINE_REFRESH_MESSAGE =
	"Offline unlock needs a refresh. Connect to the internet, then refresh it in Settings → Import & export.";

const lockedKeysSchema = z.object({
	userId: z.string(),
	credentialId: z.string(),
	prfSalt: z.string(),
	iv: z.string(),
	ciphertext: z.string(),
	digest: z.string(),
});

const toLockAdditionalData = (userId: string) =>
	`${OFFLINE_LOCK_INFO}:${userId}`;

const digestVaultKeys = (keys: Awaited<ReturnType<typeof getVaultKeys>>) =>
	hashSha256(JSON.stringify(vaultKeysSchema.parse(keys)));

const sealOfflineKeys = async ({
	prfOutput,
	prfSalt,
	credentialId,
	userId,
	keys,
}: {
	prfOutput: Uint8Array<ArrayBuffer>;
	prfSalt: string;
	credentialId: string;
	userId: string;
	keys: Awaited<ReturnType<typeof getVaultKeys>>;
}) => {
	const { encryptedData, iv } = await encryptEntry({
		vaultKey: await deriveOfflineLockKey(prfOutput),
		entry: vaultKeysSchema.parse(keys),
		additionalData: toLockAdditionalData(userId),
	});

	return {
		userId,
		credentialId,
		prfSalt,
		iv,
		ciphertext: encryptedData,
		digest: await digestVaultKeys(keys),
	};
};

const openOfflineKeys = async ({
	prfOutput,
	lockedKeys,
}: {
	prfOutput: Uint8Array<ArrayBuffer>;
	lockedKeys: z.infer<typeof lockedKeysSchema>;
}) => {
	const payload = await decryptEntry({
		vaultKey: await deriveOfflineLockKey(prfOutput),
		encryptedData: lockedKeys.ciphertext,
		iv: lockedKeys.iv,
		additionalData: toLockAdditionalData(lockedKeys.userId),
	}).catch(() => {
		throw new Error(OFFLINE_REFRESH_MESSAGE);
	});
	const keys = vaultKeysSchema.safeParse(payload);

	if (!keys.success) {
		throw new Error(OFFLINE_REFRESH_MESSAGE);
	}

	return keys.data;
};

const readLockedKeys = ({
	record,
	userId,
}: {
	record: unknown;
	userId: string;
}) => {
	if (record === undefined) {
		return { status: "missing" as const };
	}

	const lockedKeys = lockedKeysSchema.safeParse(record);

	if (!lockedKeys.success || lockedKeys.data.userId !== userId) {
		return { status: "stale" as const };
	}

	return { status: "locked" as const, lockedKeys: lockedKeys.data };
};

const isLockedKeysOutdated = async ({
	lockedKeys,
	keys,
}: {
	lockedKeys: z.infer<typeof lockedKeysSchema>;
	keys: Awaited<ReturnType<typeof getVaultKeys>>;
}) => lockedKeys.digest !== (await digestVaultKeys(keys));

export {
	isLockedKeysOutdated,
	OFFLINE_REFRESH_MESSAGE,
	openOfflineKeys,
	readLockedKeys,
	sealOfflineKeys,
};
