import mongoose from "mongoose";
import { z } from "zod";

import {
	CategoryModel,
	PasswordEntryModel,
	PendingRegistrationModel,
	UserModel,
} from "../src/db";
import { SEALED_FORMAT } from "../src/http/vaultFormat";

const NOT_SEALED = { encryptionVersion: { $ne: SEALED_FORMAT } };

await mongoose.connect(z.string().min(1).parse(process.env.MONGODB_URI), {
	serverSelectionTimeoutMS: 10_000,
});

const claimedUserIds = await UserModel.find({
	minClientVersion: { $gte: SEALED_FORMAT },
})
	.select("_id")
	.lean()
	.then((users) => users.map(({ _id }) => _id.toString()));
const inClaimedAccount = { userId: { $in: claimedUserIds } };
const outsideClaimedAccount = { userId: { $nin: claimedUserIds } };

const counts = {
	users: await UserModel.countDocuments(),
	usersNotYetMoved: await UserModel.countDocuments({
		minClientVersion: { $not: { $gte: SEALED_FORMAT } },
	}),
	usersWithLegacyKey: await UserModel.countDocuments({
		keyVersion: { $ne: 2 },
		authSalt: { $exists: true },
	}),
	usersWithOldKeysKept: await UserModel.countDocuments({
		"previousKeys.0": { $exists: true },
	}),
	plaintextMfaSecrets: await UserModel.countDocuments({
		mfaSecret: { $exists: true, $not: /^v1\./ },
	}),
	pendingSignUpsWithRawHash: await PendingRegistrationModel.countDocuments({
		authHash: { $exists: true },
	}),
	oldEntriesInAccountsNotYetMoved: await PasswordEntryModel.countDocuments({
		...NOT_SEALED,
		...outsideClaimedAccount,
	}),
	oldEntriesStuckInMovedAccounts: await PasswordEntryModel.countDocuments({
		...NOT_SEALED,
		...inClaimedAccount,
	}),
	oldCategoriesInAccountsNotYetMoved: await CategoryModel.countDocuments({
		...NOT_SEALED,
		...outsideClaimedAccount,
	}),
	oldCategoriesStuckInMovedAccounts: await CategoryModel.countDocuments({
		...NOT_SEALED,
		...inClaimedAccount,
	}),
	sealedEntriesWithPlaintextColumns: await PasswordEntryModel.countDocuments({
		encryptionVersion: SEALED_FORMAT,
		$or: [
			{ tags: { $exists: true } },
			{ favorite: { $exists: true } },
			{ isCompromised: { $exists: true } },
			{ lastUsedAt: { $exists: true } },
			{ passwordChangedAt: { $exists: true } },
		],
	}),
};

console.table(counts);
await mongoose.disconnect();
