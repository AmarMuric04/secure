import { UserModel } from "../../db";
import { hashSecret } from "../../security/secrets";
import { createHexCode } from "../../security/tokens";

const BACKUP_CODE_COUNT = 10;

const createBackupCodes = async () => {
	const backupCodes = Array.from({ length: BACKUP_CODE_COUNT }, () =>
		createHexCode(5),
	);

	return {
		backupCodes,
		backupCodeHashes: await Promise.all(backupCodes.map(hashSecret)),
	};
};

const turnOnSecondFactor = async (userId: string) => {
	const hasBackupCodes = await UserModel.exists({
		"_id": userId,
		"mfaBackupCodes.0": { $exists: true },
	});

	if (hasBackupCodes) {
		await UserModel.updateOne({ _id: userId }, { mfaEnabled: true });

		return [];
	}

	const { backupCodes, backupCodeHashes } = await createBackupCodes();
	const { modifiedCount } = await UserModel.updateOne(
		{ "_id": userId, "mfaBackupCodes.0": { $exists: false } },
		{ mfaEnabled: true, mfaBackupCodes: backupCodeHashes },
	);

	if (modifiedCount === 1) {
		return backupCodes;
	}

	await UserModel.updateOne({ _id: userId }, { mfaEnabled: true });

	return [];
};

export { turnOnSecondFactor };
