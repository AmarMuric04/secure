import { z } from "zod";

import {
	AuditLogModel,
	AuthSessionModel,
	CategoryModel,
	PasskeyModel,
	PasswordEntryModel,
	UserModel,
} from "../../db";
import { recordAudit } from "../../http/audit";
import { apiError, notFound } from "../../http/errors";
import { factory } from "../../http/factory";
import { readBody } from "../../http/request";
import {
	authHashSchema,
	settingsSchema,
	totpCodeSchema,
} from "../../http/schemas";
import { toPublicUser } from "../../http/serializers";
import { endAllSessions, endSession, requireSession } from "../../http/session";
import { sealSecret } from "../../security/secretBox";
import {
	createOtpauthUrl,
	createTotpSecret,
	findTotpStep,
	isValidTotpSecret,
} from "../../security/totp";
import { verifySecondFactor } from "../auth";
import { turnOnSecondFactor } from "./backupCodes";
import { passkeyRoutes } from "./passkeys";
import { reauthenticate } from "./reauthenticate";

const authenticatorAppAlreadyOn = () =>
	apiError({
		status: 409,
		code: "ALREADY_ENABLED",
		message: "The authenticator app is already set up",
	});

const userRoutes = factory
	.createApp()
	.use(requireSession)
	.route("/passkeys", passkeyRoutes)
	.get("/profile", async (context) => {
		const user = await UserModel.findById(context.var.auth.userId).lean();

		if (!user) {
			throw notFound("User not found");
		}

		return context.json({ user: toPublicUser(user) });
	})
	.put("/profile", async (context) => {
		const { name, settings } = await readBody({
			context,
			schema: z.object({
				name: z.string().trim().min(2).max(100).optional(),
				settings: settingsSchema.optional(),
			}),
		});
		const { userId } = context.var.auth;
		const settingUpdates = Object.fromEntries(
			Object.entries(settings ?? {}).map(([key, value]) => [
				`settings.${key}`,
				value,
			]),
		);
		const user = await UserModel.findByIdAndUpdate(
			userId,
			{ $set: { ...(name ? { name } : {}), ...settingUpdates } },
			{ returnDocument: "after" },
		).lean();

		if (!user) {
			throw notFound("User not found");
		}

		if (settings) {
			await recordAudit({
				context,
				userId,
				action: "settings_changed",
				resourceType: "user",
				resourceId: userId,
				metadata: { changedFields: Object.keys(settings) },
			});
		}

		return context.json({ user: toPublicUser(user) });
	})
	.post("/reauth", async (context) => {
		const { authHash } = await readBody({
			context,
			schema: z.object({ authHash: authHashSchema }),
		});

		await reauthenticate({
			context,
			userId: context.var.auth.userId,
			authHash,
		});

		return context.body(null, 204);
	})
	.delete("/profile", async (context) => {
		const { authHash } = await readBody({
			context,
			schema: z.object({ authHash: authHashSchema }),
		});
		const { userId } = context.var.auth;

		await reauthenticate({ context, userId, authHash });
		await Promise.all([
			PasswordEntryModel.deleteMany({ userId }),
			CategoryModel.deleteMany({ userId }),
			AuditLogModel.deleteMany({ userId }),
		]);
		await endSession(context);
		await endAllSessions(userId);
		await UserModel.deleteOne({ _id: userId });

		return context.body(null, 204);
	})
	.get("/mfa", async (context) => {
		const user = await UserModel.findById(context.var.auth.userId)
			.select("email mfaSecret")
			.lean();

		if (!user) {
			throw notFound("User not found");
		}

		if (user.mfaSecret) {
			throw authenticatorAppAlreadyOn();
		}

		const secret = createTotpSecret();

		return context.json({
			secret,
			otpauthUrl: createOtpauthUrl({ secret, email: user.email }),
		});
	})
	.post("/mfa", async (context) => {
		const { secret, code, authHash } = await readBody({
			context,
			schema: z.object({
				secret: z.string().refine(isValidTotpSecret),
				code: totpCodeSchema,
				authHash: authHashSchema,
			}),
		});
		const { userId, sessionId } = context.var.auth;

		const user = await reauthenticate({ context, userId, authHash });

		const step = findTotpStep({ secret, code, lastUsedStep: 0 });

		if (step === null) {
			throw apiError({
				status: 400,
				code: "INVALID_CODE",
				message: "Invalid verification code",
			});
		}

		const mfaSecret = sealSecret({ secret, userId });
		const { modifiedCount } = await UserModel.updateOne(
			{ _id: userId, mfaSecret: { $exists: false } },
			{ mfaSecret, mfaLastUsedStep: step },
		);

		if (modifiedCount !== 1) {
			throw authenticatorAppAlreadyOn();
		}

		const backupCodes = await turnOnSecondFactor(userId);

		const { deletedCount } = await AuthSessionModel.deleteMany({
			userId,
			_id: { $ne: sessionId },
		});

		await recordAudit({
			context,
			userId,
			action: "mfa_enabled",
			resourceType: "user",
			resourceId: userId,
			metadata: { revokedSessions: deletedCount },
		});

		return context.json({
			user: toPublicUser({
				...user.toObject(),
				mfaEnabled: true,
				mfaSecret,
			}),
			backupCodes,
		});
	})
	.delete("/mfa", async (context) => {
		const { authHash, code } = await readBody({
			context,
			schema: z.object({
				authHash: authHashSchema,
				code: totpCodeSchema,
			}),
		});
		const { userId } = context.var.auth;
		const user = await reauthenticate({ context, userId, authHash });

		if (
			!user.mfaSecret ||
			!(await verifySecondFactor({ user, method: "totp", code }))
		) {
			throw apiError({
				status: 400,
				code: "INVALID_CODE",
				message: "Invalid verification code",
			});
		}

		const hasPasskey = Boolean(await PasskeyModel.exists({ userId }));

		await UserModel.updateOne(
			{ _id: userId },
			{
				mfaEnabled: hasPasskey,
				$unset: { mfaSecret: "" },
				mfaLastUsedStep: 0,
				...(hasPasskey ? {} : { mfaBackupCodes: [] }),
			},
		);
		await recordAudit({
			context,
			userId,
			action: "mfa_disabled",
			resourceType: "user",
			resourceId: userId,
		});

		return context.json({
			user: toPublicUser({
				...user.toObject(),
				mfaEnabled: hasPasskey,
				mfaSecret: null,
			}),
		});
	});

export { userRoutes };
