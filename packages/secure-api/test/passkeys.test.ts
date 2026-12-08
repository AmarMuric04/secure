import { beforeEach, describe, expect, test } from "bun:test";

import { UserModel } from "../src/db";
import {
	callApi,
	createSessionCookie,
	createTotpCode,
	createUser,
	logIn,
	readStatus,
	resetDatabase,
	toAuthHash,
} from "./api";
import {
	addPasskey,
	createAuthenticator,
	readPasskeyChallenge,
} from "./authenticator";

const PASSWORD = "owner-password";

const createSignedInUser = async (email: string) => {
	const user = await createUser({ email, password: PASSWORD });
	const cookie = await createSessionCookie(user._id.toString());

	return { user, cookie };
};

const startMfaSignIn = async (email: string) => {
	const response = await logIn({ email, password: PASSWORD });
	const { mfaToken } = (await response.json()) as { mfaToken: string };

	return mfaToken;
};

const signInWithPasskey = ({
	mfaToken,
	response,
}: {
	mfaToken: string;
	response: unknown;
}) =>
	callApi({
		path: "/auth/mfa",
		body: { method: "passkey", mfaToken, response },
	});

const setUpAuthenticatorApp = async (cookie: string) => {
	const setup = await callApi({ method: "GET", path: "/user/mfa", cookie });
	const { secret } = (await setup.json()) as { secret: string };

	return callApi({
		path: "/user/mfa",
		cookie,
		body: {
			secret,
			code: createTotpCode(secret),
			authHash: toAuthHash(PASSWORD),
		},
	});
};

const removePasskey = async (cookie: string) => {
	const list = await callApi({
		method: "GET",
		path: "/user/passkeys",
		cookie,
	});
	const { passkeys } = (await list.json()) as { passkeys: { id: string }[] };

	return callApi({
		method: "DELETE",
		path: `/user/passkeys/${passkeys[0]?.id ?? ""}`,
		cookie,
		body: { authHash: toAuthHash(PASSWORD) },
	});
};

describe("adding a passkey", () => {
	beforeEach(resetDatabase);

	test("needs the master password", async () => {
		const { cookie } = await createSignedInUser("a@sealed.test");

		expect(
			await readStatus(
				callApi({
					path: "/user/passkeys/options",
					cookie,
					body: { authHash: toAuthHash("wrong") },
				}),
			),
		).toBe(401);
	});

	test("is refused without a challenge from the options step", async () => {
		const { cookie } = await createSignedInUser("b@sealed.test");
		const authenticator = createAuthenticator();

		expect(
			await readStatus(
				callApi({
					path: "/user/passkeys",
					cookie,
					body: {
						name: "Laptop",
						response: authenticator.register({
							challenge: "bm90LWlzc3VlZA",
						}),
					},
				}),
			),
		).toBe(400);
	});

	test("turns on two-factor, gives backup codes and signs out other sessions", async () => {
		const { user, cookie } = await createSignedInUser("c@sealed.test");
		const otherCookie = await createSessionCookie(user._id.toString());
		const { response } = await addPasskey({ cookie, password: PASSWORD });
		const { backupCodes } = (await response.json()) as {
			backupCodes: string[];
		};

		expect(response.status).toBe(201);
		expect(backupCodes).toHaveLength(10);
		const stored = await UserModel.findById(user._id);

		expect(stored?.mfaEnabled).toBe(true);
		expect(
			await readStatus(
				callApi({
					method: "GET",
					path: "/user/profile",
					cookie: otherCookie,
				}),
			),
		).toBe(401);
	});

	test("an account without a master password is told to set one", async () => {
		const user = await createUser({
			email: "d@sealed.test",
			password: null,
		});
		const cookie = await createSessionCookie(user._id.toString());
		const response = await callApi({
			path: "/user/passkeys/options",
			cookie,
			body: { authHash: toAuthHash(PASSWORD) },
		});
		const body = (await response.json()) as { error: { code: string } };

		expect(response.status).toBe(403);
		expect(body.error.code).toBe("MASTER_PASSWORD_REQUIRED");
	});
});

describe("signing in with a passkey", () => {
	beforeEach(resetDatabase);

	test("works and offers the passkey first", async () => {
		const { cookie } = await createSignedInUser("e@sealed.test");
		const { authenticator } = await addPasskey({
			cookie,
			password: PASSWORD,
		});
		const mfaToken = await startMfaSignIn("e@sealed.test");
		const { methods, challenge } = await readPasskeyChallenge({ mfaToken });

		expect(methods).toEqual(["passkey", "backup"]);
		expect(
			await readStatus(
				signInWithPasskey({
					mfaToken,
					response: authenticator.authenticate({ challenge }),
				}),
			),
		).toBe(200);
	});

	test("rejects a passkey answer made for another site", async () => {
		const { cookie } = await createSignedInUser("f@sealed.test");
		const { authenticator } = await addPasskey({
			cookie,
			password: PASSWORD,
		});
		const mfaToken = await startMfaSignIn("f@sealed.test");
		const { challenge } = await readPasskeyChallenge({ mfaToken });

		expect(
			await readStatus(
				signInWithPasskey({
					mfaToken,
					response: authenticator.authenticate({
						challenge,
						origin: "https://sealed-login.example",
					}),
				}),
			),
		).toBe(401);
	});

	test("rejects a replayed answer and a stale counter", async () => {
		const { cookie } = await createSignedInUser("g@sealed.test");
		const { authenticator } = await addPasskey({
			cookie,
			password: PASSWORD,
		});
		const firstToken = await startMfaSignIn("g@sealed.test");
		const first = await readPasskeyChallenge({ mfaToken: firstToken });
		const answer = authenticator.authenticate({
			challenge: first.challenge,
		});

		expect(
			await readStatus(
				signInWithPasskey({ mfaToken: firstToken, response: answer }),
			),
		).toBe(200);

		const secondToken = await startMfaSignIn("g@sealed.test");
		const second = await readPasskeyChallenge({ mfaToken: secondToken });

		expect(
			await readStatus(
				signInWithPasskey({ mfaToken: secondToken, response: answer }),
			),
		).toBe(401);

		const third = await readPasskeyChallenge({ mfaToken: secondToken });

		expect(second.challenge).not.toBe(third.challenge);
		expect(
			await readStatus(
				signInWithPasskey({
					mfaToken: secondToken,
					response: authenticator.authenticate({
						challenge: third.challenge,
						counter: 1,
					}),
				}),
			),
		).toBe(401);
	});
});

describe("passkeys and the authenticator app", () => {
	beforeEach(resetDatabase);

	test("the app can be set up on its own and gives backup codes", async () => {
		const { user, cookie } = await createSignedInUser("h@sealed.test");
		const response = await setUpAuthenticatorApp(cookie);
		const body = (await response.json()) as { backupCodes: string[] };
		const stored = await UserModel.findById(user._id);

		expect(response.status).toBe(200);
		expect(body.backupCodes).toHaveLength(10);
		expect(stored?.mfaEnabled).toBe(true);
	});

	test("removing the last passkey keeps two-factor on while the app is on", async () => {
		const { user, cookie } = await createSignedInUser("i@sealed.test");

		await addPasskey({ cookie, password: PASSWORD });

		const appResponse = await setUpAuthenticatorApp(cookie);
		const { backupCodes } = (await appResponse.json()) as {
			backupCodes: string[];
		};

		expect(backupCodes).toHaveLength(0);
		expect(await readStatus(removePasskey(cookie))).toBe(204);

		const stored = await UserModel.findById(user._id);

		expect(stored?.mfaEnabled).toBe(true);
		expect(stored?.mfaBackupCodes).toHaveLength(10);
	});

	test("removing the last factor turns two-factor off and clears backup codes", async () => {
		const { user, cookie } = await createSignedInUser("j@sealed.test");

		await addPasskey({ cookie, password: PASSWORD });

		expect(await readStatus(removePasskey(cookie))).toBe(204);

		const stored = await UserModel.findById(user._id);

		expect(stored?.mfaEnabled).toBe(false);
		expect(stored?.mfaBackupCodes).toHaveLength(0);
	});

	test("turning the app off keeps the passkey and backup codes", async () => {
		const { user, cookie } = await createSignedInUser("k@sealed.test");

		await addPasskey({ cookie, password: PASSWORD });
		await setUpAuthenticatorApp(cookie);

		const stored = await UserModel.findById(user._id);
		const secret = stored?.mfaSecret ?? "";

		expect(secret.startsWith("v1.")).toBe(true);

		await UserModel.updateOne(
			{ _id: user._id },
			{ $set: { mfaLastUsedStep: 0 } },
		);

		const { openSecret } = await import("../src/security/secretBox");
		const response = await callApi({
			method: "DELETE",
			path: "/user/mfa",
			cookie,
			body: {
				authHash: toAuthHash(PASSWORD),
				code: createTotpCode(
					openSecret({ value: secret, userId: user._id.toString() }),
				),
			},
		});
		const after = await UserModel.findById(user._id);

		expect(response.status).toBe(200);
		expect(after?.mfaEnabled).toBe(true);
		expect(after?.mfaSecret).toBeUndefined();
		expect(after?.mfaBackupCodes).toHaveLength(10);
	});
});
