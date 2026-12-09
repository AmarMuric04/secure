import { describe, expect, test } from "bun:test";

import { buildDemoVault } from "../src/service/demoVault";
import {
	assertStrongMasterPassword,
	loadPasswordStrength,
	readMasterPasswordError,
} from "../src/service/passwordStrength";

const checkStrength = await loadPasswordStrength();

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

	test("accept a Strong passphrase", async () => {
		await expect(
			assertStrongMasterPassword("glacier-velvet-oxford-mantis"),
		).resolves.toBeUndefined();
	});
});
