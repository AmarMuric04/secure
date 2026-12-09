import { z } from "zod";

import {
	AuthSessionModel,
	PasskeyModel,
	PasskeyRegistrationModel,
	UserModel,
} from "../../db";
import { recordAudit } from "../../http/audit";
import { apiError, notFound } from "../../http/errors";
import { factory } from "../../http/factory";
import { readBody } from "../../http/request";
import {
	authHashSchema,
	objectIdSchema,
	passkeyRegistrationSchema,
} from "../../http/schemas";
import {
	createRegistrationOptions,
	verifyRegistration,
} from "../../security/passkeys";
import { turnOnSecondFactor } from "./backupCodes";
import { reauthenticate } from "./reauthenticate";

const MAX_PASSKEYS = 20;
const REGISTRATION_TTL_MS = 5 * 60_000;

const toPasskey = (passkey: {
	_id: { toString: () => string };
	credentialId: string;
	transports?: string[];
	name: string;
	createdAt: Date;
	lastUsedAt?: Date | null;
}) => ({
	id: passkey._id.toString(),
	credentialId: passkey.credentialId,
	transports: passkey.transports ?? [],
	name: passkey.name,
	createdAt: passkey.createdAt.toISOString(),
	lastUsedAt: passkey.lastUsedAt?.toISOString() ?? null,
});

const enforcePasskeyLimit = async (userId: string) => {
	if ((await PasskeyModel.countDocuments({ userId })) >= MAX_PASSKEYS) {
		throw apiError({
			status: 403,
			code: "QUOTA_EXCEEDED",
			message: `An account can have up to ${MAX_PASSKEYS} passkeys`,
		});
	}
};

const passkeyRoutes = factory
	.createApp()
	.get("/", async (context) => {
		const passkeys = await PasskeyModel.find({
			userId: context.var.auth.userId,
		})
			.select("credentialId transports name createdAt lastUsedAt")
			.sort({ createdAt: 1 })
			.lean();

		return context.json({ passkeys: passkeys.map(toPasskey) });
	})
	.post("/options", async (context) => {
		const { authHash } = await readBody({
			context,
			schema: z.object({ authHash: authHashSchema }),
		});
		const { userId } = context.var.auth;
		const user = await reauthenticate({ context, userId, authHash });

		await enforcePasskeyLimit(userId);

		const options = await createRegistrationOptions({
			context,
			userId,
			email: user.email,
		});

		await PasskeyRegistrationModel.updateOne(
			{ userId },
			{
				challenge: options.challenge,
				expiresAt: new Date(Date.now() + REGISTRATION_TTL_MS),
			},
			{ upsert: true },
		);

		return context.json({ options });
	})
	.post("/", async (context) => {
		const { name, response } = await readBody({
			context,
			schema: z.object({
				name: z.string().trim().min(1).max(60),
				response: passkeyRegistrationSchema,
			}),
		});
		const { userId, sessionId } = context.var.auth;
		const registration = await PasskeyRegistrationModel.findOneAndDelete({
			userId,
			expiresAt: { $gt: new Date() },
		}).lean();
		const credential = registration
			? await verifyRegistration({
					context,
					response,
					expectedChallenge: registration.challenge,
				})
			: null;

		if (!credential) {
			throw apiError({
				status: 400,
				code: "PASSKEY_REJECTED",
				message: "The passkey couldn't be added. Please try again.",
			});
		}

		await enforcePasskeyLimit(userId);

		const passkey = await PasskeyModel.create({
			userId,
			name,
			credentialId: credential.id,
			publicKey: Buffer.from(credential.publicKey).toString("base64url"),
			counter: credential.counter,
			transports: credential.transports,
		});
		const backupCodes = await turnOnSecondFactor(userId);
		const { deletedCount } = await AuthSessionModel.deleteMany({
			userId,
			_id: { $ne: sessionId },
		});

		await recordAudit({
			context,
			userId,
			action: "passkey_added",
			resourceType: "user",
			resourceId: userId,
			metadata: {
				passkeyId: passkey._id.toString(),
				revokedSessions: deletedCount,
			},
		});

		return context.json({ passkey: toPasskey(passkey), backupCodes }, 201);
	})
	.delete("/:id", async (context) => {
		const { authHash } = await readBody({
			context,
			schema: z.object({ authHash: authHashSchema }),
		});
		const id = objectIdSchema.safeParse(context.req.param("id"));
		const { userId } = context.var.auth;
		await reauthenticate({ context, userId, authHash });

		const { deletedCount } = id.success
			? await PasskeyModel.deleteOne({ _id: id.data, userId })
			: { deletedCount: 0 };

		if (deletedCount !== 1) {
			throw notFound("Passkey not found");
		}

		if ((await PasskeyModel.countDocuments({ userId })) === 0) {
			await UserModel.updateOne(
				{ _id: userId, mfaSecret: { $exists: false } },
				{ mfaEnabled: false, mfaBackupCodes: [], mfaLastUsedStep: 0 },
			);
		}

		await recordAudit({
			context,
			userId,
			action: "passkey_removed",
			resourceType: "user",
			resourceId: userId,
			metadata: { passkeyId: id.data },
		});

		return context.body(null, 204);
	});

export { passkeyRoutes };
