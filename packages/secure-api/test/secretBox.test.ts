import { beforeEach, describe, expect, test } from "bun:test";

import { UserModel } from "../src/db";
import { openSecret, sealSecret } from "../src/security/secretBox";
import { createTotpSecret } from "../src/security/totp";
import {
	callApi,
	createTotpCode,
	createUser,
	logIn,
	resetDatabase,
} from "./api";

const OWNER = { email: "owner@sealed.test", password: "owner-password" };

const finishSignIn = async (secret: string) => {
	const response = await logIn(OWNER);
	const { mfaToken } = (await response.json()) as { mfaToken: string };

	return callApi({
		path: "/auth/mfa",
		body: { method: "totp", code: createTotpCode(secret), mfaToken },
	});
};

describe("two-factor secrets at rest", () => {
	beforeEach(resetDatabase);

	test("a sealed secret opens only for its own user", () => {
		const secret = createTotpSecret();
		const sealed = sealSecret({ secret, userId: "user-a" });

		expect(sealed).not.toContain(secret);
		expect(openSecret({ value: sealed, userId: "user-a" })).toBe(secret);
		expect(() => openSecret({ value: sealed, userId: "user-b" })).toThrow();
	});

	test("sign-in works with a sealed secret", async () => {
		const user = await createUser(OWNER);
		const secret = createTotpSecret();

		await UserModel.updateOne(
			{ _id: user._id },
			{
				mfaEnabled: true,
				mfaSecret: sealSecret({ secret, userId: user._id.toString() }),
			},
		);

		const response = await finishSignIn(secret);

		expect(response.status).toBe(200);
	});

	test("a secret that isn't sealed is refused", () => {
		expect(() =>
			openSecret({ value: createTotpSecret(), userId: "user-a" }),
		).toThrow();
	});
});
