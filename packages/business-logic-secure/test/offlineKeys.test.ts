import { describe, expect, test } from "bun:test";

import {
	isLockedKeysOutdated,
	OFFLINE_REFRESH_MESSAGE,
	openOfflineKeys,
	readLockedKeys,
	sealOfflineKeys,
} from "../src/service/offlineKeys";
import { readPrfOutput } from "../src/service/passkeyGate";

const USER_ID = "user-1";

const SAVED_KEYS = {
	salt: "c2FsdA",
	encryptedVaultKey: "d3JhcHBlZA",
	keyVersion: 2 as const,
	keyEpoch: 1,
	previousKeys: [{ epoch: 0, encryptedKey: "b2xk" }],
};

const toPrfOutput = (fill: number) => new Uint8Array(32).fill(fill);

const sealForUser = (userId: string) =>
	sealOfflineKeys({
		prfOutput: toPrfOutput(7),
		prfSalt: "cHJmLXNhbHQ",
		credentialId: "credential-1",
		userId,
		keys: SAVED_KEYS,
	});

describe("locking the saved vault keys with a passkey", () => {
	test("opens with the same passkey output", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		expect(
			await openOfflineKeys({ prfOutput: toPrfOutput(7), lockedKeys }),
		).toEqual(SAVED_KEYS);
	});

	test("stores no plaintext keys", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		expect(Object.keys(lockedKeys).sort()).toEqual([
			"ciphertext",
			"credentialId",
			"digest",
			"iv",
			"prfSalt",
			"userId",
		]);
		expect(JSON.stringify(lockedKeys)).not.toContain(
			SAVED_KEYS.encryptedVaultKey,
		);
	});

	test("refuses another passkey's output", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		await expect(
			openOfflineKeys({ prfOutput: toPrfOutput(8), lockedKeys }),
		).rejects.toThrow(OFFLINE_REFRESH_MESSAGE);
	});

	test("refuses a copy moved to another account", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		await expect(
			openOfflineKeys({
				prfOutput: toPrfOutput(7),
				lockedKeys: { ...lockedKeys, userId: "user-2" },
			}),
		).rejects.toThrow(OFFLINE_REFRESH_MESSAGE);
	});
});

describe("keeping the locked keys fresh", () => {
	test("keeps them while the server's keys are unchanged", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		expect(
			await isLockedKeysOutdated({
				lockedKeys,
				keys: { ...SAVED_KEYS },
			}),
		).toBe(false);
	});

	test("needs a refresh once the server's keys change", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		expect(
			await isLockedKeysOutdated({
				lockedKeys,
				keys: { ...SAVED_KEYS, salt: "bmV3LXNhbHQ", keyEpoch: 2 },
			}),
		).toBe(true);
	});
});

describe("reading the saved keys record", () => {
	test("returns a locked record for its account", async () => {
		const lockedKeys = await sealForUser(USER_ID);

		expect(readLockedKeys({ record: lockedKeys, userId: USER_ID })).toEqual(
			{
				status: "locked",
				lockedKeys,
			},
		);
	});

	test("drops a plaintext record saved before the passkey lock", () => {
		expect(
			readLockedKeys({
				record: { userId: USER_ID, response: SAVED_KEYS },
				userId: USER_ID,
			}),
		).toEqual({ status: "stale" });
	});

	test("drops another account's record", async () => {
		expect(
			readLockedKeys({
				record: await sealForUser("user-2"),
				userId: USER_ID,
			}),
		).toEqual({ status: "stale" });
	});

	test("reports a missing record", () => {
		expect(readLockedKeys({ record: undefined, userId: USER_ID })).toEqual({
			status: "missing",
		});
	});
});

describe("reading the passkey's PRF output", () => {
	test("accepts a 32-byte result", () => {
		expect(
			readPrfOutput({
				prf: { results: { first: toPrfOutput(3).buffer } },
			}),
		).toEqual(toPrfOutput(3));
	});

	test("reports a passkey without PRF support", () => {
		expect(readPrfOutput({})).toBeNull();
		expect(readPrfOutput({ prf: { enabled: false } })).toBeNull();
		expect(
			readPrfOutput({ prf: { results: { first: new Uint8Array(0) } } }),
		).toBeNull();
	});
});
