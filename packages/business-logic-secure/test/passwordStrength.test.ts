import { afterAll, beforeEach, describe, expect, spyOn, test } from "bun:test";

import { buildDemoVault } from "../src/service/demoVault";
import { areChecksMet, isEmailAddress } from "../src/service/accountSecurity";
import {
	assertStrongMasterPassword,
	loadPasswordStrength,
	readMasterPasswordChecks,
	readMasterPasswordError,
} from "../src/service/passwordStrength";

const checkStrength = await loadPasswordStrength();
const KOLOSSEUM_SUFFIX = "29F5962E1C9338AE264DBFDD534C298B7B5";

const fetchSpy = spyOn(globalThis, "fetch");
const fakeFetch = Object.assign(
	async (input: RequestInfo | URL) =>
		new Response(
			String(input).endsWith("/8A1BF")
				? `${KOLOSSEUM_SUFFIX}:2777\r\n`
				: "0000000000000000000000000000000000A:1\r\n",
		),
	{ preconnect: globalThis.fetch.preconnect },
);

beforeEach(() => {
	fetchSpy.mockClear();
	fetchSpy.mockImplementation(fakeFetch);
});

afterAll(() => {
	fetchSpy.mockRestore();
});

describe("password strength", () => {
	test("rates random-word passphrases above common passwords", () => {
		expect(checkStrength("correct-horse-battery-staple").score).toBe(4);
		expect(checkStrength("Password123!").score).toBeLessThan(2);
	});

	test("can reach Very strong", () => {
		expect(checkStrength("tq8#Vf2!mZr6@Lw9pXe4").label).toBe("Very strong");
	});

	test("explains a common password", () => {
		expect(checkStrength("Password123!").feedback[0]).toBe(
			"This is similar to a commonly used password.",
		);
	});

	test("keeps the demo vault's scores in line with the meter", () => {
		for (const entry of buildDemoVault(0).passwords) {
			expect(entry.passwordStrength).toBe(
				checkStrength(entry.password).score,
			);
		}
	});
});

describe("new master passwords", () => {
	test("need at least 12 characters", () => {
		const password = "Xq7!vR2#pL";

		expect(
			readMasterPasswordError({
				password,
				strength: checkStrength(password),
			}),
		).toBe("Use at least 12 characters");
	});

	test("refuse anything below Strong", async () => {
		await expect(
			assertStrongMasterPassword("password1234"),
		).rejects.toThrow("Choose a Strong or Very strong master password.");
	});

	test("refuse a leaked password the estimator rates Very strong", async () => {
		expect(checkStrength("Kolosseum123").label).toBe("Very strong");
		await expect(
			assertStrongMasterPassword("Kolosseum123"),
		).rejects.toThrow("This password has appeared in 2,777 data breaches.");
	});

	test("send only the first five characters of the hash", async () => {
		await assertStrongMasterPassword("Kolosseum123").catch(() => null);

		expect(String(fetchSpy.mock.calls[0]?.[0])).toEndWith("/range/8A1BF");
	});

	test("accept a Strong passphrase that never leaked", async () => {
		await expect(
			assertStrongMasterPassword("glacier-velvet-oxford-mantis"),
		).resolves.toBeUndefined();
	});
});

describe("master password checklist", () => {
	const passphrase = "glacier-velvet-oxford-mantis";

	test("is met only when long, Strong and confirmed", () => {
		const checks = readMasterPasswordChecks({
			password: passphrase,
			confirmation: passphrase,
			strength: checkStrength(passphrase),
		});

		expect(areChecksMet(checks)).toBe(true);
		expect(
			areChecksMet(
				readMasterPasswordChecks({
					password: passphrase,
					confirmation: "glacier-velvet",
					strength: checkStrength(passphrase),
				}),
			),
		).toBe(false);
	});

	test("waits for the strength check to load", () => {
		const checks = readMasterPasswordChecks({
			password: passphrase,
			confirmation: passphrase,
			strength: null,
		});

		expect(
			checks.find((check) => check.label === "Strong or better")?.isMet,
		).toBe(false);
	});

	test("refuses reusing the current password when changing it", () => {
		const checks = readMasterPasswordChecks({
			password: passphrase,
			confirmation: passphrase,
			strength: checkStrength(passphrase),
			currentPassword: passphrase,
		});

		expect(
			checks.find((check) => check.label === "Not your current one")
				?.isMet,
		).toBe(false);
	});
});

describe("email addresses", () => {
	test("need a name, an at sign and a domain", () => {
		expect(isEmailAddress("me@example.com")).toBe(true);
		expect(isEmailAddress(" me@example.com ")).toBe(true);
		expect(isEmailAddress("me@example")).toBe(false);
		expect(isEmailAddress("me example.com")).toBe(false);
	});
});
