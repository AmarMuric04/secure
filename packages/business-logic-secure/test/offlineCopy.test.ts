import { describe, expect, test } from "bun:test";
import { vaultKeysSchema } from "secure-service";

import {
	loadWithOfflineCopy,
	OFFLINE_COPY_KEYS,
	readSavedResponse,
	resolveOfflineCopyEnabled,
	toVaultCopyKey,
} from "../src/service/offlineCopy";

const SAVED_KEYS = {
	salt: "c2FsdA",
	encryptedVaultKey: "d3JhcHBlZA",
	keyVersion: 2 as const,
	keyEpoch: 1,
	previousKeys: [],
};

const toFailure = ({ status, code }: { status: number; code: string }) =>
	new Error("Request failed", { cause: { status, code } });

const OFFLINE_FAILURE = toFailure({ status: 0, code: "OFFLINE" });

const createSavedStore = (saved: string | null) => {
	const writes: string[] = [];

	return {
		writes,
		readSaved: async () => saved,
		save: async (response: string) => {
			writes.push(response);
		},
	};
};

describe("keeping an offline copy", () => {
	test("is on by default only when the app runs installed", () => {
		expect(
			resolveOfflineCopyEnabled({
				storedValue: null,
				isStandalone: true,
			}),
		).toBe(true);
		expect(
			resolveOfflineCopyEnabled({
				storedValue: null,
				isStandalone: false,
			}),
		).toBe(false);
	});

	test("follows the choice made on this device", () => {
		expect(
			resolveOfflineCopyEnabled({
				storedValue: "off",
				isStandalone: true,
			}),
		).toBe(false);
		expect(
			resolveOfflineCopyEnabled({
				storedValue: "on",
				isStandalone: false,
			}),
		).toBe(true);
		expect(
			resolveOfflineCopyEnabled({
				storedValue: "maybe",
				isStandalone: false,
			}),
		).toBe(false);
	});

	test("stores each vault variant under its own key", () => {
		expect(toVaultCopyKey(false)).toBe(OFFLINE_COPY_KEYS.activeVault);
		expect(toVaultCopyKey(true)).toBe(OFFLINE_COPY_KEYS.fullVault);
	});
});

describe("loading with an offline copy", () => {
	test("saves the raw server response when the network answers", async () => {
		const store = createSavedStore("old ciphertext");

		const result = await loadWithOfflineCopy({
			fetchLatest: async () => "new ciphertext",
			...store,
		});

		expect(result).toEqual({
			response: "new ciphertext",
			isSavedCopy: false,
		});
		expect(store.writes).toEqual(["new ciphertext"]);
	});

	test("falls back to the saved copy only when the network is down", async () => {
		const store = createSavedStore("old ciphertext");

		const result = await loadWithOfflineCopy({
			fetchLatest: async () => {
				throw OFFLINE_FAILURE;
			},
			...store,
		});

		expect(result).toEqual({
			response: "old ciphertext",
			isSavedCopy: true,
		});
		expect(store.writes).toEqual([]);
	});

	test("passes server errors through untouched", async () => {
		for (const failure of [
			toFailure({ status: 401, code: "UNAUTHORIZED" }),
			toFailure({ status: 403, code: "FORBIDDEN" }),
			toFailure({ status: 500, code: "UNKNOWN" }),
			new Error("Something else"),
		]) {
			const store = createSavedStore("old ciphertext");

			await expect(
				loadWithOfflineCopy({
					fetchLatest: async () => {
						throw failure;
					},
					...store,
				}),
			).rejects.toBe(failure);
		}
	});

	test("reports the network error when nothing was saved", async () => {
		await expect(
			loadWithOfflineCopy({
				fetchLatest: async () => {
					throw OFFLINE_FAILURE;
				},
				...createSavedStore(null),
			}),
		).rejects.toBe(OFFLINE_FAILURE);
	});
});

describe("reading a saved response", () => {
	test("returns it for the account that saved it", () => {
		expect(
			readSavedResponse({
				record: { userId: "user-1", response: SAVED_KEYS },
				userId: "user-1",
				schema: vaultKeysSchema,
			}),
		).toEqual(SAVED_KEYS);
	});

	test("ignores another account's copy", () => {
		expect(
			readSavedResponse({
				record: { userId: "user-2", response: SAVED_KEYS },
				userId: "user-1",
				schema: vaultKeysSchema,
			}),
		).toBeNull();
	});

	test("ignores missing or malformed copies", () => {
		expect(
			readSavedResponse({
				record: undefined,
				userId: "user-1",
				schema: vaultKeysSchema,
			}),
		).toBeNull();
		expect(
			readSavedResponse({
				record: {
					userId: "user-1",
					response: { ...SAVED_KEYS, keyVersion: 7 },
				},
				userId: "user-1",
				schema: vaultKeysSchema,
			}),
		).toBeNull();
	});
});
