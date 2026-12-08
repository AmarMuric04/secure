import { z } from "zod";

import {
	AuditLogModel,
	CategoryModel,
	MfaChallengeModel,
	PendingRegistrationModel,
	UserModel,
} from "../../db";
import { sendSignUpAttemptNotice } from "../../email/sendSignUpAttemptNotice";
import { sendVerificationCode } from "../../email/sendVerificationCode";
import { recordAudit } from "../../http/audit";
import { apiError, invalidCredentials } from "../../http/errors";
import { factory } from "../../http/factory";
import {
	enforceRateLimit,
	getClientIp,
	readBody,
	UNKNOWN_IP,
} from "../../http/request";
import {
	authHashSchema,
	emailSchema,
	encryptedVaultKeySchema,
	saltSchema,
} from "../../http/schemas";
import { toPublicUser } from "../../http/serializers";
import { startSession } from "../../http/session";
import { refundRateLimit } from "../../security/rateLimit";
import { hashSecret, verifySecret } from "../../security/secrets";
import {
	createNumericCode,
	createToken,
	hashToken,
	isEqualSecret,
	signValue,
} from "../../security/tokens";
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from "./defaults";

const MINUTE_MS = 60_000;
const REGISTRATION_TTL_MS = 15 * MINUTE_MS;
const MFA_CHALLENGE_TTL_MS = 5 * MINUTE_MS;
const MAX_CODE_ATTEMPTS = 5;
const KNOWN_IP_MS = 30 * 24 * 60 * MINUTE_MS;
const KEPT_PENDING_REGISTRATIONS = 2;

const dropOldPendingRegistrations = async (email: string) => {
	const older = await PendingRegistrationModel.find({ email })
		.sort({ _id: -1 })
		.skip(KEPT_PENDING_REGISTRATIONS)
		.select("_id")
		.lean();

	if (older.length > 0) {
		await PendingRegistrationModel.deleteMany({
			_id: { $in: older.map(({ _id }) => _id) },
		});
	}
};

const readStoredAuthHash = async (pending: {
	hashedAuthHash?: string | null;
	authHash?: string | null;
}) => {
	if (pending.hashedAuthHash) {
		return pending.hashedAuthHash;
	}

	if (pending.authHash) {
		return hashSecret(pending.authHash);
	}

	throw new Error("Pending registration has no auth hash");
};

const isKnownIp = async ({ userId, ip }: { userId: string; ip: string }) => {
	if (ip === UNKNOWN_IP) {
		return false;
	}

	return !!(await AuditLogModel.exists({
		userId,
		action: "login",
		ipAddress: ip,
		createdAt: { $gte: new Date(Date.now() - KNOWN_IP_MS) },
	}));
};

const readLoginFailureLimits = async ({
	email,
	ip,
	userId,
}: {
	email: string;
	ip: string;
	userId: string | undefined;
}) => {
	const byEmailAndIp = {
		limit: "loginFailuresByEmailAndIp" as const,
		subject: `${email}:${ip}`,
	};

	if (userId && (await isKnownIp({ userId, ip }))) {
		return [byEmailAndIp];
	}

	return [
		byEmailAndIp,
		{ limit: "loginFailuresByEmail" as const, subject: email },
	];
};

const credentialRoutes = factory
	.createApp()
	.post("/salt", async (context) => {
		const { email } = await readBody({
			context,
			schema: z.object({ email: emailSchema }),
		});

		await enforceRateLimit({
			limit: "saltByIp",
			subject: getClientIp(context),
		});

		const user = await UserModel.findOne({ email, status: "active" })
			.select("authSalt")
			.lean();

		return context.json({
			salt: user?.authSalt ?? signValue(`salt:${email}`),
		});
	})
	.post("/register", async (context) => {
		const registration = await readBody({
			context,
			schema: z.object({
				email: emailSchema,
				name: z.string().trim().min(2).max(100).optional(),
				authHash: authHashSchema,
				salt: saltSchema,
				encryptedVaultKey: encryptedVaultKeySchema,
			}),
		});

		await enforceRateLimit({
			limit: "registerByIp",
			subject: getClientIp(context),
		});
		await enforceRateLimit({
			limit: "registerByEmail",
			subject: registration.email,
		});

		const { authHash, ...profile } = registration;
		const isExistingAccount = !!(await UserModel.exists({
			email: registration.email,
		}));
		const token = createToken();
		const code = createNumericCode(6);

		await dropOldPendingRegistrations(registration.email);
		await PendingRegistrationModel.create({
			...profile,
			hashedAuthHash: await hashSecret(authHash),
			tokenHash: hashToken(token),
			codeHash: signValue(`registration:${code}`),
			expiresAt: new Date(Date.now() + REGISTRATION_TTL_MS),
		});

		try {
			await (isExistingAccount
				? sendSignUpAttemptNotice(registration.email)
				: sendVerificationCode({ email: registration.email, code }));
		} catch (error) {
			console.error("Verification email failed", error);
			await PendingRegistrationModel.deleteOne({
				tokenHash: hashToken(token),
			});
			throw apiError({
				status: 502,
				code: "EMAIL_FAILED",
				message:
					"Failed to send the verification email. Please try again.",
			});
		}

		return context.json({ token });
	})
	.post("/register/confirm", async (context) => {
		const { token, code } = await readBody({
			context,
			schema: z.object({
				token: z.string().min(1),
				code: z.string().regex(/^\d{6}$/),
			}),
		});
		const pending = await PendingRegistrationModel.findOneAndUpdate(
			{
				tokenHash: hashToken(token),
				expiresAt: { $gt: new Date() },
				attempts: { $lt: MAX_CODE_ATTEMPTS },
			},
			{ $inc: { attempts: 1 } },
			{ returnDocument: "after" },
		).lean();

		if (!pending) {
			throw apiError({
				status: 400,
				code: "INVALID_TOKEN",
				message: "This code has expired. Please start again.",
			});
		}

		if (
			!isEqualSecret({
				left: signValue(`registration:${code}`),
				right: pending.codeHash,
			})
		) {
			throw apiError({
				status: 400,
				code: "INVALID_CODE",
				message: "Invalid verification code",
			});
		}

		await PendingRegistrationModel.deleteOne({ _id: pending._id });

		if (await UserModel.exists({ email: pending.email })) {
			throw apiError({
				status: 409,
				code: "EMAIL_EXISTS",
				message: "An account with this email already exists",
			});
		}

		const user = await UserModel.create({
			email: pending.email,
			name: pending.name,
			authProvider: "credentials",
			authHash: await readStoredAuthHash(pending),
			authSalt: pending.salt,
			encryptedVaultKey: pending.encryptedVaultKey,
			keyVersion: 2,
			emailVerified: true,
			emailVerifiedAt: new Date(),
			settings: DEFAULT_SETTINGS,
		});
		const userId = user._id.toString();

		await CategoryModel.insertMany(
			DEFAULT_CATEGORIES.map((category) => ({
				...category,
				userId,
				isDefault: true,
			})),
		);
		await startSession({ context, userId });
		await recordAudit({
			context,
			userId,
			action: "login",
			resourceType: "user",
			resourceId: userId,
			metadata: { registration: true },
		});

		return context.json({ user: toPublicUser(user) }, 201);
	})
	.post("/login", async (context) => {
		const { email, authHash } = await readBody({
			context,
			schema: z.object({ email: emailSchema, authHash: authHashSchema }),
		});

		const ip = getClientIp(context);

		await enforceRateLimit({ limit: "loginByIp", subject: ip });

		const user = await UserModel.findOne({ email, status: "active" });
		const failureLimits = await readLoginFailureLimits({
			email,
			ip,
			userId: user?._id.toString(),
		});

		for (const failureLimit of failureLimits) {
			await enforceRateLimit(failureLimit);
		}

		const isValid = await verifySecret({
			secret: authHash,
			secretHash: user?.authHash,
		});

		if (!user || !isValid) {
			if (user) {
				await recordAudit({
					context,
					userId: user._id.toString(),
					action: "login_failed",
					resourceType: "user",
					metadata: { reason: "invalid_password" },
				});
			}

			throw invalidCredentials();
		}

		await Promise.all(failureLimits.map(refundRateLimit));

		const userId = user._id.toString();

		if (user.mfaEnabled) {
			const mfaToken = createToken();

			await MfaChallengeModel.create({
				userId,
				tokenHash: hashToken(mfaToken),
				expiresAt: new Date(Date.now() + MFA_CHALLENGE_TTL_MS),
			});

			return context.json({ status: "mfa" as const, mfaToken });
		}

		await startSession({ context, userId });
		await recordAudit({
			context,
			userId,
			action: "login",
			resourceType: "user",
			resourceId: userId,
		});

		return context.json({
			status: "authenticated" as const,
			user: toPublicUser(user),
		});
	});

export { credentialRoutes, MFA_CHALLENGE_TTL_MS };
