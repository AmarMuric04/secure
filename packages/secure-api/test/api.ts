import { createHash, createHmac, randomBytes } from "node:crypto";

import { app } from "../src";
import { connectDatabase } from "../src/db";
import { hashSecret } from "../src/security/secrets";
import { hashToken } from "../src/security/tokens";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const DAY_MS = 24 * 60 * 60_000;

const toAuthHash = (password: string) =>
	createHash("sha256").update(password).digest("hex");

const callApi = ({
	method = "POST",
	path,
	body,
	ip = "203.0.113.1",
	cookie,
	clientVersion,
	client = "web",
	sessionToken,
	fetchSite,
}: {
	method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
	path: string;
	body?: unknown;
	ip?: string;
	cookie?: string;
	clientVersion?: number;
	client?: "web" | "extension";
	sessionToken?: string;
	fetchSite?: string;
}) =>
	app.request(`/api${path}`, {
		method,
		headers: {
			"x-secure-client": client,
			"x-real-ip": ip,
			"content-type": "application/json",
			...(cookie ? { cookie } : {}),
			...(sessionToken
				? { authorization: `Bearer ${sessionToken}` }
				: {}),
			...(fetchSite ? { "sec-fetch-site": fetchSite } : {}),
			...(clientVersion === undefined
				? {}
				: { "x-secure-client-version": String(clientVersion) }),
		},
		body: body === undefined ? undefined : JSON.stringify(body),
	});

const readStatus = async (request: Response | Promise<Response>) => {
	const response = await request;

	return response.status;
};

const readSessionCookie = (response: Response) =>
	response.headers.get("set-cookie")?.split(";")[0] ?? "";

const resetDatabase = async () => {
	const mongoose = await connectDatabase();

	await mongoose.connection.dropDatabase();
};

const decodeBase32 = (encoded: string) => {
	const bits = [...encoded]
		.map((character) =>
			BASE32_ALPHABET.indexOf(character).toString(2).padStart(5, "0"),
		)
		.join("");

	return Buffer.from(
		Array.from({ length: Math.floor(bits.length / 8) }, (_, index) =>
			Number.parseInt(bits.slice(index * 8, index * 8 + 8), 2),
		),
	);
};

const createTotpCode = (secret: string) => {
	const counter = Buffer.alloc(8);

	counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));

	const digest = createHmac("sha1", decodeBase32(secret))
		.update(counter)
		.digest();
	const offset = (digest.at(-1) ?? 0) & 0xf;

	return String(
		(digest.readUInt32BE(offset) & 0x7f_ff_ff_ff) % 1_000_000,
	).padStart(6, "0");
};

const createUser = async ({
	email,
	password,
}: {
	email: string;
	password: string | null;
}) => {
	const { UserModel } = await import("../src/db");

	return UserModel.create({
		email,
		authProvider: password ? "credentials" : "google",
		authHash: password ? await hashSecret(toAuthHash(password)) : undefined,
		authSalt: "a".repeat(32),
		encryptedVaultKey: "v2.aaaa.bbbb",
		keyVersion: 2,
		emailVerified: true,
	});
};

const createSessionCookie = async (userId: string) => {
	const { AuthSessionModel } = await import("../src/db");
	const token = randomBytes(32).toString("hex");

	await AuthSessionModel.create({
		userId,
		tokenHash: hashToken(token),
		lastActiveAt: new Date(),
		expiresAt: new Date(Date.now() + DAY_MS),
		absoluteExpiresAt: new Date(Date.now() + DAY_MS),
	});

	return `__Host-session=${token}`;
};

const logIn = ({
	email,
	password,
	ip,
}: {
	email: string;
	password: string;
	ip?: string;
}) =>
	callApi({
		path: "/auth/login",
		body: { email, authHash: toAuthHash(password) },
		ip,
	});

export {
	callApi,
	createSessionCookie,
	createTotpCode,
	createUser,
	logIn,
	readSessionCookie,
	readStatus,
	resetDatabase,
	toAuthHash,
};
