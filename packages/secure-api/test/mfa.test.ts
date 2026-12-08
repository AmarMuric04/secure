import { beforeEach, describe, expect, test } from "bun:test";

import {
	callApi,
	createSessionCookie,
	createTotpCode,
	createUser,
	readStatus,
	resetDatabase,
	toAuthHash,
} from "./api";

const PASSWORD = "owner-password";

const startSetup = async (cookie: string) => {
	const response = await callApi({ method: "GET", path: "/user/mfa", cookie });
	const { secret } = (await response.json()) as { secret: string };

	return secret;
};

const enableMfa = ({
	cookie,
	secret,
	authHash,
}: {
	cookie: string;
	secret: string;
	authHash: string;
}) =>
	callApi({
		path: "/user/mfa",
		cookie,
		body: { secret, code: createTotpCode(secret), authHash },
	});

describe("turning on two-factor", () => {
	beforeEach(resetDatabase);

	test("a wrong master password is rejected", async () => {
		const user = await createUser({ email: "a@sealed.test", password: PASSWORD });
		const cookie = await createSessionCookie(user._id.toString());
		const secret = await startSetup(cookie);

		expect(
			await readStatus(
				enableMfa({ cookie, secret, authHash: toAuthHash("wrong") }),
			),
		).toBe(401);
	});

	test("the right password turns it on and signs out other sessions", async () => {
		const user = await createUser({ email: "b@sealed.test", password: PASSWORD });
		const cookie = await createSessionCookie(user._id.toString());
		const otherCookie = await createSessionCookie(user._id.toString());
		const secret = await startSetup(cookie);

		expect(
			await readStatus(
				enableMfa({ cookie, secret, authHash: toAuthHash(PASSWORD) }),
			),
		).toBe(200);
		expect(
			await readStatus(
				callApi({ method: "GET", path: "/user/profile", cookie: otherCookie }),
			),
		).toBe(401);
		expect(
			await readStatus(
				callApi({ method: "GET", path: "/user/profile", cookie }),
			),
		).toBe(200);
	});

	test("an account without a master password is told to set one", async () => {
		const user = await createUser({ email: "c@sealed.test", password: null });
		const cookie = await createSessionCookie(user._id.toString());
		const secret = await startSetup(cookie);
		const response = await enableMfa({
			cookie,
			secret,
			authHash: toAuthHash(PASSWORD),
		});
		const body = (await response.json()) as { error: { code: string } };

		expect(response.status).toBe(403);
		expect(body.error.code).toBe("MASTER_PASSWORD_REQUIRED");
	});
});
