import { z } from "zod";

import {
	AuthSessionModel,
	CategoryModel,
	PasswordEntryModel,
	UserModel,
} from "../../db";
import { recordAudit, recordFailedReauthentication } from "../../http/audit";
import { apiError, invalidCredentials, notFound } from "../../http/errors";
import {
	CLIENT_VERSION_HEADER,
	readClientVersion,
} from "../../http/clientVersion";
import { factory } from "../../http/factory";
import {
	assertCurrentEpoch,
	matchEpoch,
	matchStaleEpoch,
	ROTATED_FORMAT,
} from "../../http/keyEpoch";
import { enforceRateLimit, readBody } from "../../http/request";
import {
	authHashSchema,
	encryptedVaultKeySchema,
	keyEpochSchema,
	previousKeysSchema,
	saltSchema,
} from "../../http/schemas";
import { SEALED_FORMAT } from "../../http/vaultFormat";
import { hashSecret, verifySecret } from "../../security/secrets";

const assertRotatingClient = (header: string | undefined) => {
	if (readClientVersion(header) < ROTATED_FORMAT) {
		throw apiError({
			status: 409,
			code: "CLIENT_OUTDATED",
			message: "Tessera was updated. Reload the page to continue.",
		});
	}
};

const assertCoversEveryKey = ({
	previousKeys,
	requiredEpochs,
}: {
	previousKeys: { epoch: number }[];
	requiredEpochs: number[];
}) => {
	const sent = previousKeys.map(({ epoch }) => epoch).toSorted();
	const required = requiredEpochs.toSorted();

	if (
		sent.length !== required.length ||
		sent.some((epoch, index) => epoch !== required[index])
	) {
		throw apiError({
			status: 409,
			code: "KEYS_CHANGED",
			message:
				"Your master password was changed elsewhere. Sign in again.",
		});
	}
};

const countStaleRecords = ({
	userId,
	keyEpoch,
}: {
	userId: string;
	keyEpoch: number;
}) => {
	const filter = {
		userId,
		encryptionVersion: SEALED_FORMAT,
		...matchStaleEpoch(keyEpoch),
	};

	return Promise.all([
		PasswordEntryModel.countDocuments(filter),
		CategoryModel.countDocuments(filter),
	]).then(([entries, categories]) => entries + categories);
};

const keyRoutes = factory
	.createApp()
	.get("/", async (context) => {
		const user = await UserModel.findById(context.var.auth.userId)
			.select(
				"authSalt encryptedVaultKey keyVersion keyEpoch previousKeys",
			)
			.lean();

		if (!user) {
			throw notFound("User not found");
		}

		const isWrapped =
			user.keyVersion === 2 && Boolean(user.encryptedVaultKey);

		return context.json({
			salt: user.authSalt ?? null,
			encryptedVaultKey: isWrapped
				? (user.encryptedVaultKey ?? null)
				: null,
			keyVersion: isWrapped ? 2 : 1,
			keyEpoch: user.keyEpoch ?? 0,
			previousKeys: (user.previousKeys ?? []).map(
				({ epoch, encryptedKey }) => ({ epoch, encryptedKey }),
			),
		});
	})
	.post("/", async (context) => {
		const { salt, authHash, encryptedVaultKey } = await readBody({
			context,
			schema: z.object({
				salt: saltSchema,
				authHash: authHashSchema,
				encryptedVaultKey: encryptedVaultKeySchema,
			}),
		});
		const { userId } = context.var.auth;
		const { modifiedCount } = await UserModel.updateOne(
			{ _id: userId, authSalt: null },
			{
				authSalt: salt,
				authHash: await hashSecret(authHash),
				encryptedVaultKey,
				keyVersion: 2,
			},
		);

		if (modifiedCount !== 1) {
			throw apiError({
				status: 409,
				code: "ALREADY_SETUP",
				message: "A master password is already set for this vault",
			});
		}

		await recordAudit({
			context,
			userId,
			action: "vault_key_created",
			resourceType: "user",
			resourceId: userId,
		});

		return context.json({ keyVersion: 2 }, 201);
	})
	.put("/", async (context) => {
		const { authHash, encryptedVaultKey } = await readBody({
			context,
			schema: z.object({
				authHash: authHashSchema,
				encryptedVaultKey: encryptedVaultKeySchema,
			}),
		});
		const { userId } = context.var.auth;

		await enforceRateLimit({
			limit: "reauthenticateByUser",
			subject: userId,
		});

		const user = await UserModel.findById(userId).select(
			"authHash keyVersion",
		);

		if (
			!(await verifySecret({
				secret: authHash,
				secretHash: user?.authHash,
			}))
		) {
			await recordFailedReauthentication({ context, userId });
			throw invalidCredentials();
		}

		const { modifiedCount } = await UserModel.updateOne(
			{ _id: userId, keyVersion: { $ne: 2 } },
			{ encryptedVaultKey, keyVersion: 2 },
		);

		if (modifiedCount === 1) {
			await recordAudit({
				context,
				userId,
				action: "vault_key_upgraded",
				resourceType: "user",
				resourceId: userId,
			});
		}

		return context.json({ keyVersion: 2 });
	})
	.patch("/", async (context) => {
		assertRotatingClient(context.req.header(CLIENT_VERSION_HEADER));

		const {
			currentAuthHash,
			salt,
			authHash,
			encryptedVaultKey,
			keyEpoch,
			previousKeys,
		} = await readBody({
			context,
			schema: z.object({
				currentAuthHash: authHashSchema,
				salt: saltSchema,
				authHash: authHashSchema,
				encryptedVaultKey: encryptedVaultKeySchema,
				keyEpoch: keyEpochSchema,
				previousKeys: previousKeysSchema,
			}),
		});
		const { userId, sessionId } = context.var.auth;

		await enforceRateLimit({
			limit: "reauthenticateByUser",
			subject: userId,
		});

		const user = await UserModel.findById(userId)
			.select("authHash keyVersion keyEpoch previousKeys.epoch")
			.lean();

		if (
			!user ||
			!(await verifySecret({
				secret: currentAuthHash,
				secretHash: user.authHash,
			}))
		) {
			await recordFailedReauthentication({ context, userId });
			throw invalidCredentials();
		}

		if (user.keyVersion !== 2) {
			throw apiError({
				status: 409,
				code: "LEGACY_VAULT_KEY",
				message:
					"Unlock your vault once before changing the master password",
			});
		}

		const currentEpoch = user.keyEpoch ?? 0;

		if (keyEpoch !== currentEpoch + 1) {
			throw apiError({
				status: 409,
				code: "KEYS_CHANGED",
				message:
					"Your master password was changed elsewhere. Sign in again.",
			});
		}

		assertCoversEveryKey({
			previousKeys,
			requiredEpochs: [
				currentEpoch,
				...(user.previousKeys ?? []).map(({ epoch }) => epoch),
			],
		});

		const { modifiedCount } = await UserModel.updateOne(
			{
				_id: userId,
				keyVersion: 2,
				authHash: user.authHash,
				keyEpoch: matchEpoch(currentEpoch),
			},
			{
				$set: {
					authSalt: salt,
					authHash: await hashSecret(authHash),
					encryptedVaultKey,
					keyEpoch,
					previousKeys,
				},
				$max: { minClientVersion: ROTATED_FORMAT },
			},
		);

		if (modifiedCount !== 1) {
			throw apiError({
				status: 409,
				code: "KEYS_CHANGED",
				message:
					"Your master password was changed elsewhere. Sign in again.",
			});
		}

		const { deletedCount } = await AuthSessionModel.deleteMany({
			userId,
			_id: { $ne: sessionId },
		});

		await recordAudit({
			context,
			userId,
			action: "master_password_changed",
			resourceType: "user",
			resourceId: userId,
			metadata: { revokedSessions: deletedCount },
		});

		return context.json({ revokedSessions: deletedCount });
	})
	.post("/retire", async (context) => {
		const body = await readBody({
			context,
			schema: z.object({ keyEpoch: keyEpochSchema }),
		});
		const { auth } = context.var;
		const keyEpoch = assertCurrentEpoch({ auth, keyEpoch: body.keyEpoch });
		const { userId } = auth;

		if ((await countStaleRecords({ userId, keyEpoch })) > 0) {
			throw apiError({
				status: 409,
				code: "RESEAL_PENDING",
				message: "Some entries still use your previous master password",
			});
		}

		await UserModel.updateOne(
			{ _id: userId, keyEpoch: matchEpoch(keyEpoch) },
			{ $set: { previousKeys: [] } },
		);

		return context.body(null, 204);
	});

export { keyRoutes };
