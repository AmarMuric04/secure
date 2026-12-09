import { describe, expect, test } from "bun:test";

import {
	isConfirmationFresh,
	isPasskeyRequired,
	isUserVerified,
	toBase64Url,
} from "../src/service/passkeyGate";
import {
	closeVault,
	markIdentityConfirmed,
	openVault,
	readIdentityConfirmedAt,
} from "../src/vaultSession";

const toAuthenticatorData = (flags: number) => {
	const bytes = new Uint8Array(37);

	bytes[32] = flags;

	return toBase64Url(bytes);
};

describe("asking for a passkey", () => {
	test("applies to every entry or only to flagged ones", () => {
		expect(isPasskeyRequired({ requireForAll: true })).toBe(true);
		expect(
			isPasskeyRequired({
				requireForAll: false,
				entry: { requiresPasskey: true },
			}),
		).toBe(true);
		expect(
			isPasskeyRequired({
				requireForAll: false,
				entry: { requiresPasskey: false },
			}),
		).toBe(false);
	});

	test("stays confirmed for the chosen minutes, and briefly for every time", () => {
		const now = 1_000_000;

		expect(
			isConfirmationFresh({
				confirmedAt: now - 4 * 60_000,
				graceMinutes: 5,
				now,
			}),
		).toBe(true);
		expect(
			isConfirmationFresh({
				confirmedAt: now - 6 * 60_000,
				graceMinutes: 5,
				now,
			}),
		).toBe(false);
		expect(
			isConfirmationFresh({
				confirmedAt: now - 5_000,
				graceMinutes: 0,
				now,
			}),
		).toBe(true);
		expect(
			isConfirmationFresh({
				confirmedAt: now - 20_000,
				graceMinutes: 0,
				now,
			}),
		).toBe(false);
		expect(
			isConfirmationFresh({ confirmedAt: null, graceMinutes: 60, now }),
		).toBe(false);
	});

	test("needs the device lock, not just a touch", () => {
		expect(isUserVerified(toAuthenticatorData(0x05))).toBe(true);
		expect(isUserVerified(toAuthenticatorData(0x01))).toBe(false);
	});

	test("locking forgets the confirmation", async () => {
		const vaultKey = await crypto.subtle.generateKey(
			{ name: "AES-GCM", length: 256 },
			false,
			["encrypt", "decrypt"],
		);

		openVault({ vaultKey, keyEpoch: 0, previousKeys: [] });
		markIdentityConfirmed();
		expect(readIdentityConfirmedAt()).not.toBeNull();

		closeVault();
		expect(readIdentityConfirmedAt()).toBeNull();
	});
});
