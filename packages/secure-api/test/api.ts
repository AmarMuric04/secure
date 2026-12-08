import { createHash } from "node:crypto";

import { app } from "../src";
import { connectDatabase } from "../src/db";
import { hashSecret } from "../src/security/secrets";

const toAuthHash = (password: string) =>
	createHash("sha256").update(password).digest("hex");

const callApi = ({
	method = "POST",
	path,
	body,
	ip = "203.0.113.1",
	cookie,
}: {
	method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
	path: string;
	body?: unknown;
	ip?: string;
	cookie?: string;
}) =>
	app.request(`/api${path}`, {
		method,
		headers: {
			"x-secure-client": "web",
			"x-real-ip": ip,
			"content-type": "application/json",
			...(cookie ? { cookie } : {}),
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

const createUser = async ({
	email,
	password,
}: {
	email: string;
	password: string;
}) => {
	const { UserModel } = await import("../src/db");

	return UserModel.create({
		email,
		authProvider: "credentials",
		authHash: await hashSecret(toAuthHash(password)),
		authSalt: "a".repeat(32),
		encryptedVaultKey: "v2.aaaa.bbbb",
		keyVersion: 2,
		emailVerified: true,
	});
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
	createUser,
	logIn,
	readSessionCookie,
	readStatus,
	resetDatabase,
	toAuthHash,
};
