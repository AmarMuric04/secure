import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";

import { PendingRegistrationModel, UserModel } from "../src/db";
import { verifySecret } from "../src/security/secrets";
import { hashToken, signValue } from "../src/security/tokens";
import {
	callApi,
	createUser,
	logIn,
	readStatus,
	resetDatabase,
	toAuthHash,
} from "./api";

const EMAIL = "new@sealed.test";
const PASSWORD = "new-password";

const register = (email: string) =>
	callApi({
		path: "/auth/register",
		body: {
			email,
			name: "<b>Mallory</b>",
			authHash: toAuthHash(PASSWORD),
			salt: "b".repeat(32),
			encryptedVaultKey: "v2.aaaa.bbbb",
		},
	});

const confirm = ({ token, code }: { token: string; code: string }) =>
	callApi({ path: "/auth/register/confirm", body: { token, code } });

const readToken = async (response: Response) => {
	const { token } = (await response.json()) as { token: string };

	return token;
};

describe("sign-up", () => {
	const consoleInfo = spyOn(console, "info").mockImplementation(() => null);

	beforeEach(async () => {
		await resetDatabase();
		consoleInfo.mockClear();
	});

	afterEach(() => {
		consoleInfo.mockClear();
	});

	const readSentCode = () => {
		const line = String(consoleInfo.mock.calls.at(-1)?.[0] ?? "");

		return /: (\d{6})$/.exec(line)?.[1] ?? "";
	};

	test("a new email gets a code and the auth hash is stored hashed", async () => {
		const response = await register(EMAIL);
		const token = await readToken(response);
		const pending = await PendingRegistrationModel.findOne({
			email: EMAIL,
		}).lean();

		expect(response.status).toBe(200);
		expect(pending?.authHash).toBeUndefined();
		expect(pending?.hashedAuthHash?.startsWith("$2")).toBe(true);

		const confirmed = await confirm({ token, code: readSentCode() });

		expect(confirmed.status).toBe(201);
		expect(await readStatus(logIn({ email: EMAIL, password: PASSWORD }))).toBe(
			200,
		);
	});

	test("an existing email looks the same but only gets a notice", async () => {
		await createUser({ email: EMAIL, password: "owner-password" });

		const response = await register(EMAIL);
		const token = await readToken(response);
		const lastLog = String(consoleInfo.mock.calls.at(-1)?.[0] ?? "");

		expect(response.status).toBe(200);
		expect(token.length).toBeGreaterThan(20);
		expect(lastLog).toContain("Sign-up attempt notice");
		expect(await readStatus(confirm({ token, code: "000000" }))).toBe(400);

		const owner = await UserModel.findOne({ email: EMAIL }).lean();

		expect(
			await verifySecret({
				secret: toAuthHash("owner-password"),
				secretHash: owner?.authHash,
			}),
		).toBe(true);
	});

	test("a new sign-up keeps the two before it", async () => {
		for (let index = 0; index < 3; index += 1) {
			await PendingRegistrationModel.create({
				email: EMAIL,
				tokenHash: hashToken(`older-${index}`),
				codeHash: signValue("registration:123456"),
				hashedAuthHash: "$2b$12$placeholder",
				salt: "b".repeat(32),
				encryptedVaultKey: "v2.aaaa.bbbb",
				expiresAt: new Date(Date.now() + 60_000),
			});
		}

		await register(EMAIL);

		const remaining = await PendingRegistrationModel.find({ email: EMAIL })
			.select("tokenHash")
			.lean();

		expect(remaining).toHaveLength(3);
		expect(remaining.map(({ tokenHash }) => tokenHash)).not.toContain(
			hashToken("older-0"),
		);
	});

	test("a pending sign-up from before the change still confirms", async () => {
		await PendingRegistrationModel.create({
			email: EMAIL,
			tokenHash: hashToken("legacy-token"),
			codeHash: signValue("registration:654321"),
			authHash: toAuthHash(PASSWORD),
			salt: "b".repeat(32),
			encryptedVaultKey: "v2.aaaa.bbbb",
			expiresAt: new Date(Date.now() + 60_000),
		});

		expect(
			await readStatus(confirm({ token: "legacy-token", code: "654321" })),
		).toBe(201);
		expect(await readStatus(logIn({ email: EMAIL, password: PASSWORD }))).toBe(
			200,
		);
	});
});
