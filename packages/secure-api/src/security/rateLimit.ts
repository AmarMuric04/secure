import { RateLimitBucketModel } from "../db";

const MINUTE = 60_000;

const RATE_LIMITS = {
	saltByIp: { windowMs: 15 * MINUTE, maxAttempts: 60 },
	loginByIp: { windowMs: 15 * MINUTE, maxAttempts: 30 },
	loginFailuresByEmailAndIp: { windowMs: 15 * MINUTE, maxAttempts: 10 },
	loginFailuresByEmail: { windowMs: 60 * MINUTE, maxAttempts: 100 },
	mfaByUser: { windowMs: 15 * MINUTE, maxAttempts: 10 },
	registerByIp: { windowMs: 60 * MINUTE, maxAttempts: 10 },
	registerByEmail: { windowMs: 60 * MINUTE, maxAttempts: 3 },
	reauthenticateByUser: { windowMs: 15 * MINUTE, maxAttempts: 10 },
	oauthByIp: { windowMs: 15 * MINUTE, maxAttempts: 30 },
} as const;

const readWindow = (limit: keyof typeof RATE_LIMITS) => {
	const { windowMs } = RATE_LIMITS[limit];
	const windowIndex = Math.floor(Date.now() / windowMs);

	return {
		windowIndex,
		endsAt: (windowIndex + 1) * windowMs,
	};
};

const consumeRateLimit = async ({
	limit,
	subject,
}: {
	limit: keyof typeof RATE_LIMITS;
	subject: string;
}) => {
	const { windowIndex, endsAt } = readWindow(limit);
	const bucket = await RateLimitBucketModel.findOneAndUpdate(
		{ key: `${limit}:${subject}:${windowIndex}` },
		{
			$inc: { count: 1 },
			$setOnInsert: { expiresAt: new Date(endsAt) },
		},
		{ upsert: true, returnDocument: "after" },
	).lean();

	return {
		isAllowed: bucket.count <= RATE_LIMITS[limit].maxAttempts,
		retryAfterSeconds: Math.ceil((endsAt - Date.now()) / 1_000),
	};
};

const refundRateLimit = async ({
	limit,
	subject,
}: Parameters<typeof consumeRateLimit>[0]) => {
	const { windowIndex } = readWindow(limit);

	await RateLimitBucketModel.updateOne(
		{ key: `${limit}:${subject}:${windowIndex}`, count: { $gt: 0 } },
		{ $inc: { count: -1 } },
	);
};

export { consumeRateLimit, refundRateLimit };
