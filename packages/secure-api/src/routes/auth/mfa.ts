import type { Context } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { z } from "zod";

import { MfaChallengeModel, PasskeyModel, UserModel } from "../../db";
import { recordAudit } from "../../http/audit";
import { apiError } from "../../http/errors";
import { factory } from "../../http/factory";
import { enforceRateLimit, readBody } from "../../http/request";
import { passkeyAssertionSchema, totpCodeSchema } from "../../http/schemas";
import { toPublicUser } from "../../http/serializers";
import { startSession } from "../../http/session";
import {
	createAuthenticationOptions,
	verifyAuthentication,
} from "../../security/passkeys";
import {
	isSealedSecret,
	openSecret,
	sealSecret,
} from "../../security/secretBox";
import { verifySecret } from "../../security/secrets";
import { findTotpStep } from "../../security/totp";
import { hashToken } from "../../security/tokens";

const MAX_MFA_ATTEMPTS = 5;
const MFA_COOKIE = "mfa";

const mfaTokenSchema = z.string().min(1).optional();

const mfaBodySchema = z.discriminatedUnion("method", [
	z.object({
		method: z.literal("passkey"),
		response: passkeyAssertionSchema,
		mfaToken: mfaTokenSchema,
	}),
	z.object({
		method: z.literal("totp"),
		code: totpCodeSchema,
		mfaToken: mfaTokenSchema,
	}),
	z.object({
		method: z.literal("backup"),
		code: z
			.string()
			.trim()
			.regex(/^[a-f\d]{8,10}$/i)
			.transform((code) => code.toUpperCase()),
		mfaToken: mfaTokenSchema,
	}),
]);

const consumeTotpCode = async ({
	userId,
	secret,
	code,
	lastUsedStep,
}: {
	userId: string;
	secret: string;
	code: string;
	lastUsedStep: number;
}) => {
	const step = findTotpStep({ secret, code, lastUsedStep });

	if (step === null) {
		return false;
	}

	const { modifiedCount } = await UserModel.updateOne(
		{ _id: userId, mfaLastUsedStep: { $lt: step } },
		{ mfaLastUsedStep: step },
	);

	return modifiedCount === 1;
};

const consumeBackupCode = async ({
	userId,
	code,
	codeHashes,
}: {
	userId: string;
	code: string;
	codeHashes: string[];
}) => {
	for (const codeHash of codeHashes) {
		if (await verifySecret({ secret: code, secretHash: codeHash })) {
			const { modifiedCount } = await UserModel.updateOne(
				{ _id: userId, mfaBackupCodes: codeHash },
				{ $pull: { mfaBackupCodes: codeHash } },
			);

			return modifiedCount === 1;
		}
	}

	return false;
};

const verifySecondFactor = async ({
	user,
	method,
	code,
}: {
	user: {
		_id: { toString: () => string };
		mfaSecret?: string | null;
		mfaLastUsedStep?: number | null;
		mfaBackupCodes?: string[] | null;
	};
	method: "totp" | "backup";
	code: string;
}) => {
	const userId = user._id.toString();

	if (method === "backup") {
		return consumeBackupCode({
			userId,
			code,
			codeHashes: user.mfaBackupCodes ?? [],
		});
	}

	if (!user.mfaSecret) {
		return false;
	}

	if (!isSealedSecret(user.mfaSecret)) {
		await UserModel.updateOne(
			{ _id: userId, mfaSecret: user.mfaSecret },
			{ mfaSecret: sealSecret({ secret: user.mfaSecret, userId }) },
		);
	}

	return consumeTotpCode({
		userId,
		secret: openSecret({ value: user.mfaSecret, userId }),
		code,
		lastUsedStep: user.mfaLastUsedStep ?? 0,
	});
};

const readOpenChallengeFilter = ({
	context,
	mfaToken,
}: {
	context: Context;
	mfaToken?: string;
}) => {
	const token = mfaToken ?? getCookie(context, MFA_COOKIE, "host");

	if (!token) {
		return null;
	}

	return {
		tokenHash: hashToken(token),
		expiresAt: { $gt: new Date() },
		attempts: { $lt: MAX_MFA_ATTEMPTS },
	};
};

const takeChallenge = async (
	request: Parameters<typeof readOpenChallengeFilter>[0],
) => {
	const filter = readOpenChallengeFilter(request);

	if (!filter) {
		return null;
	}

	return MfaChallengeModel.findOneAndUpdate(
		filter,
		{ $inc: { attempts: 1 }, $unset: { passkeyChallenge: "" } },
		{ returnDocument: "before" },
	).lean();
};

const expiredChallenge = () =>
	apiError({
		status: 401,
		code: "INVALID_CHALLENGE",
		message: "This sign-in attempt has expired. Please sign in again.",
	});

const readMfaMethods = async (user: {
	_id: { toString: () => string };
	mfaSecret?: string | null;
	mfaBackupCodes?: string[] | null;
}) => {
	const hasPasskey = await PasskeyModel.exists({
		userId: user._id.toString(),
	});

	return [
		...(hasPasskey ? ["passkey" as const] : []),
		...(user.mfaSecret ? ["totp" as const] : []),
		...((user.mfaBackupCodes ?? []).length > 0 ? ["backup" as const] : []),
	];
};

const verifyMfaAttempt = async ({
	context,
	user,
	body,
	passkeyChallenge,
}: {
	context: Context;
	user: Parameters<typeof verifySecondFactor>[0]["user"];
	body: z.infer<typeof mfaBodySchema>;
	passkeyChallenge?: string | null;
}) => {
	if (body.method !== "passkey") {
		return verifySecondFactor({
			user,
			method: body.method,
			code: body.code,
		});
	}

	if (!passkeyChallenge) {
		return false;
	}

	return verifyAuthentication({
		context,
		userId: user._id.toString(),
		response: body.response,
		expectedChallenge: passkeyChallenge,
	});
};

const mfaRoutes = factory
	.createApp()
	.post("/mfa/options", async (context) => {
		const { mfaToken } = await readBody({
			context,
			schema: z.object({ mfaToken: mfaTokenSchema }),
		});
		const filter = readOpenChallengeFilter({ context, mfaToken });
		const challenge = filter
			? await MfaChallengeModel.findOne(filter).lean()
			: null;

		if (!challenge) {
			throw expiredChallenge();
		}

		const user = await UserModel.findOne({
			_id: challenge.userId,
			status: "active",
			mfaEnabled: true,
		})
			.select("mfaSecret mfaBackupCodes")
			.lean();

		if (!user) {
			throw expiredChallenge();
		}

		const passkeyOptions = await createAuthenticationOptions({
			context,
			userId: challenge.userId,
		});

		if (passkeyOptions) {
			await MfaChallengeModel.updateOne(
				{ _id: challenge._id },
				{ passkeyChallenge: passkeyOptions.challenge },
			);
		}

		return context.json({
			methods: await readMfaMethods(user),
			passkeyOptions,
		});
	})
	.post("/mfa", async (context) => {
		const body = await readBody({ context, schema: mfaBodySchema });
		const { method, mfaToken } = body;
		const challenge = await takeChallenge({ context, mfaToken });

		if (!challenge) {
			throw expiredChallenge();
		}

		await enforceRateLimit({
			limit: "mfaByUser",
			subject: challenge.userId,
		});

		const user = await UserModel.findOne({
			_id: challenge.userId,
			status: "active",
			mfaEnabled: true,
		});

		if (
			!user ||
			!(await verifyMfaAttempt({
				context,
				user,
				body,
				passkeyChallenge: challenge.passkeyChallenge,
			}))
		) {
			await recordAudit({
				context,
				userId: challenge.userId,
				action: "login_failed",
				resourceType: "user",
				metadata: { reason: "invalid_mfa_code", method },
			});

			throw apiError({
				status: 401,
				code: "INVALID_CODE",
				message:
					method === "passkey"
						? "That passkey didn't work. Try again or use a code."
						: "Invalid verification code",
			});
		}

		const userId = user._id.toString();

		await MfaChallengeModel.deleteOne({ _id: challenge._id });
		deleteCookie(context, MFA_COOKIE, {
			prefix: "host",
			path: "/",
			secure: true,
		});
		await startSession({ context, userId });
		await recordAudit({
			context,
			userId,
			action: "login",
			resourceType: "user",
			resourceId: userId,
			metadata: { mfaMethod: method },
		});

		return context.json({ user: toPublicUser(user) });
	});

export { MFA_COOKIE, mfaRoutes, verifySecondFactor };
