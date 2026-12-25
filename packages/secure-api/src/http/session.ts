import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";

import { AuthSessionModel, UserModel } from "../db";
import { createToken, hashToken } from "../security/tokens";
import { apiError } from "./errors";
import { factory } from "./factory";
import { getClientIp, getUserAgent } from "./request";

const SESSION_COOKIE = "session";
const HOUR_MS = 60 * 60 * 1_000;
const IDLE_TIMEOUT_MS = 7 * 24 * HOUR_MS;
const ABSOLUTE_TIMEOUT_MS = 30 * 24 * HOUR_MS;
const TOUCH_INTERVAL_MS = HOUR_MS;
const CLIENT_HEADER = "x-secure-client";
const BEARER_PREFIX = "Bearer ";

const readClient = (context: Context) =>
	context.req.header(CLIENT_HEADER) === "extension" ? "extension" : "web";

const readSessionToken = (context: Context) => {
	if (readClient(context) === "web") {
		return getCookie(context, SESSION_COOKIE, "host");
	}

	const authorization = context.req.header("authorization");

	return authorization?.startsWith(BEARER_PREFIX)
		? authorization.slice(BEARER_PREFIX.length)
		: undefined;
};

const startSession = async ({
	context,
	userId,
}: {
	context: Context;
	userId: string;
}) => {
	const token = createToken();
	const now = Date.now();
	const absoluteExpiresAt = new Date(now + ABSOLUTE_TIMEOUT_MS);
	const client = readClient(context);

	await AuthSessionModel.create({
		userId,
		client,
		tokenHash: hashToken(token),
		userAgent: getUserAgent(context),
		ipAddress: getClientIp(context),
		lastActiveAt: new Date(now),
		expiresAt: new Date(now + IDLE_TIMEOUT_MS),
		absoluteExpiresAt,
	});

	await UserModel.updateOne(
		{ _id: userId },
		{ lastLoginAt: new Date(now), lastActiveAt: new Date(now) },
	);

	if (client === "extension") {
		return token;
	}

	setCookie(context, SESSION_COOKIE, token, {
		prefix: "host",
		path: "/",
		secure: true,
		httpOnly: true,
		sameSite: "Strict",
		maxAge: ABSOLUTE_TIMEOUT_MS / 1_000,
	});

	return null;
};

const findSession = async (context: Context) => {
	const token = readSessionToken(context);

	if (!token) {
		return null;
	}

	const now = Date.now();
	const session = await AuthSessionModel.findOne({
		tokenHash: hashToken(token),
		client:
			readClient(context) === "extension"
				? "extension"
				: { $ne: "extension" },
		expiresAt: { $gt: new Date(now) },
		absoluteExpiresAt: { $gt: new Date(now) },
	}).lean();

	if (!session) {
		return null;
	}

	if (now - session.lastActiveAt.getTime() > TOUCH_INTERVAL_MS) {
		await AuthSessionModel.updateOne(
			{ _id: session._id },
			{
				lastActiveAt: new Date(now),
				expiresAt: new Date(
					Math.min(
						now + IDLE_TIMEOUT_MS,
						session.absoluteExpiresAt.getTime(),
					),
				),
			},
		);
	}

	return { userId: session.userId, sessionId: session._id.toString() };
};

const endSession = async (context: Context) => {
	const token = readSessionToken(context);

	if (token) {
		await AuthSessionModel.deleteOne({ tokenHash: hashToken(token) });
	}

	if (readClient(context) === "extension") {
		return;
	}

	deleteCookie(context, SESSION_COOKIE, {
		prefix: "host",
		path: "/",
		secure: true,
	});
};

const endAllSessions = (userId: string) =>
	AuthSessionModel.deleteMany({ userId });

const requireSession = factory.createMiddleware(async ($context, $next) => {
	const session = await findSession($context);

	if (!session) {
		throw apiError({
			status: 401,
			code: "UNAUTHORIZED",
			message: "Not signed in",
		});
	}

	const user = await UserModel.findOne({
		_id: session.userId,
		status: "active",
	})
		.select("minClientVersion keyEpoch previousKeys.epoch")
		.lean();

	if (!user) {
		await endSession($context);
		throw apiError({
			status: 401,
			code: "UNAUTHORIZED",
			message: "Not signed in",
		});
	}

	$context.set("auth", {
		...session,
		minClientVersion: user.minClientVersion ?? 0,
		keyEpoch: user.keyEpoch ?? 0,
		previousKeyEpochs: (user.previousKeys ?? []).map(({ epoch }) => epoch),
	});
	await $next();
});

export { endAllSessions, endSession, requireSession, startSession };
