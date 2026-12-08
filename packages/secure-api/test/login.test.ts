import { beforeEach, describe, expect, test } from "bun:test";

import { createUser, logIn, readStatus, resetDatabase } from "./api";

const OWNER = { email: "owner@sealed.test", password: "owner-password" };
const OWNER_IP = "198.51.100.7";

const guessFrom = (ip: string) =>
	logIn({ email: OWNER.email, password: "wrong-guess", ip });

describe("login lockout", () => {
	beforeEach(async () => {
		await resetDatabase();
		await createUser(OWNER);
	});

	test("ten failures from one IP block that IP only", async () => {
		for (let attempt = 0; attempt < 10; attempt += 1) {
			expect(await readStatus(guessFrom("203.0.113.9"))).toBe(401);
		}

		expect(await readStatus(guessFrom("203.0.113.9"))).toBe(429);
		expect(await readStatus(logIn({ ...OWNER, ip: OWNER_IP }))).toBe(200);
	});

	test("successful logins do not count as failures", async () => {
		for (let attempt = 0; attempt < 15; attempt += 1) {
			expect(await readStatus(logIn({ ...OWNER, ip: OWNER_IP }))).toBe(200);
		}
	});

	test(
		"a known IP still signs in after the per-email cap",
		async () => {
		expect(await readStatus(logIn({ ...OWNER, ip: OWNER_IP }))).toBe(200);

		for (let index = 0; index < 100; index += 1) {
			await guessFrom(`192.0.2.${index}`);
		}

		expect(await readStatus(guessFrom("192.0.2.200"))).toBe(429);
		expect(
			await readStatus(logIn({ ...OWNER, ip: "203.0.113.50" })),
		).toBe(429);
		expect(await readStatus(logIn({ ...OWNER, ip: OWNER_IP }))).toBe(200);
		},
		{ timeout: 120_000 },
	);
});
