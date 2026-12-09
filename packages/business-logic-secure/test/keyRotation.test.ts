import { describe, expect, test } from "bun:test";
import {
	createRecordId,
	createVaultKey,
	openPreviousKeys,
	rotateVaultKey,
	unlockVaultKey,
} from "crypto-service";

import { decryptVault, sealEntry } from "../src/service/vaultEntries";
import { buildFormatMigration } from "../src/service/vaultFormat";
import { openVault } from "../src/vaultSession";

const NOW = "2026-12-08T10:00:00.000Z";

const createWrappingKey = () =>
	crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, [
		"wrapKey",
		"unwrapKey",
	]);

const sealStoredEntry = async (title: string) => {
	const sealed = await sealEntry({
		id: createRecordId(),
		entry: {
			title,
			password: `${title}-password`,
			categoryId: null,
			tags: [],
			favorite: false,
			isCompromised: false,
			requiresPasskey: false,
		},
		lastUsedAt: null,
		passwordChangedAt: NOW,
	});

	return {
		...sealed,
		revision: 0,
		tags: [],
		favorite: false,
		passwordStrength: 0,
		isCompromised: false,
		isReused: false,
		createdAt: NOW,
		updatedAt: NOW,
		lastUsedAt: null,
		passwordChangedAt: null,
		deletedAt: null,
	};
};

const rotate = async ({
	currentWrappingKey,
	encryptedVaultKey,
	keyEpoch,
	previousKeys,
}: {
	currentWrappingKey: CryptoKey;
	encryptedVaultKey: string;
	keyEpoch: number;
	previousKeys: { epoch: number; encryptedKey: string }[];
}) => {
	const nextWrappingKey = await createWrappingKey();
	const rotated = await rotateVaultKey({
		currentWrappingKey,
		nextWrappingKey,
		encryptedVaultKey,
		keyEpoch,
		previousKeys,
	});

	openVault({
		vaultKey: rotated.vaultKey,
		keyEpoch: rotated.keyEpoch,
		previousKeys: await openPreviousKeys({
			vaultKey: rotated.vaultKey,
			previousKeys: rotated.previousKeys,
		}),
	});

	return { ...rotated, wrappingKey: nextWrappingKey };
};

describe("changing the master password", () => {
	test("makes a new key and still opens records sealed under the old ones", async () => {
		const firstWrappingKey = await createWrappingKey();
		const first = await createVaultKey(firstWrappingKey);

		openVault({ vaultKey: first.vaultKey, keyEpoch: 0, previousKeys: [] });

		const oldest = await sealStoredEntry("oldest");
		const second = await rotate({
			currentWrappingKey: firstWrappingKey,
			encryptedVaultKey: first.encryptedVaultKey,
			keyEpoch: 0,
			previousKeys: [],
		});
		const middle = await sealStoredEntry("middle");

		expect(middle.keyEpoch).toBe(1);

		const third = await rotate({
			currentWrappingKey: second.wrappingKey,
			encryptedVaultKey: second.encryptedVaultKey,
			keyEpoch: second.keyEpoch,
			previousKeys: second.previousKeys,
		});

		expect(third.keyEpoch).toBe(2);
		expect(third.previousKeys.map(({ epoch }) => epoch)).toEqual([1, 0]);
		await expect(
			unlockVaultKey({
				wrappingKey: second.wrappingKey,
				encryptedVaultKey: third.encryptedVaultKey,
			}),
		).rejects.toThrow();

		const vault = await decryptVault({
			passwords: [oldest, middle],
			categories: [],
			layout: {},
		});

		expect(vault.passwords.map(({ title }) => title)).toEqual([
			"oldest",
			"middle",
		]);

		const batches = await buildFormatMigration(vault);
		const resealed = batches.flatMap((batch) => batch.entries);

		expect(resealed.map(({ keyEpoch }) => keyEpoch)).toEqual([2, 2]);

		openVault({
			vaultKey: third.vaultKey,
			keyEpoch: third.keyEpoch,
			previousKeys: [],
		});

		const reopened = await decryptVault({
			passwords: [oldest, middle].map((stored) => ({
				...stored,
				...resealed.find(({ id }) => id === stored.id),
			})),
			categories: [],
			layout: {},
		});

		expect(reopened.passwords.map(({ title }) => title)).toEqual([
			"oldest",
			"middle",
		]);
	});

	test("a previous key can't be passed off as another epoch's", async () => {
		const wrappingKey = await createWrappingKey();
		const initial = await createVaultKey(wrappingKey);
		const rotated = await rotateVaultKey({
			currentWrappingKey: wrappingKey,
			nextWrappingKey: await createWrappingKey(),
			encryptedVaultKey: initial.encryptedVaultKey,
			keyEpoch: 0,
			previousKeys: [],
		});

		await expect(
			openPreviousKeys({
				vaultKey: rotated.vaultKey,
				previousKeys: rotated.previousKeys.map((previous) => ({
					...previous,
					epoch: 7,
				})),
			}),
		).rejects.toThrow();
	});

	test("the wrong current password changes nothing", async () => {
		const initial = await createVaultKey(await createWrappingKey());

		await expect(
			rotateVaultKey({
				currentWrappingKey: await createWrappingKey(),
				nextWrappingKey: await createWrappingKey(),
				encryptedVaultKey: initial.encryptedVaultKey,
				keyEpoch: 0,
				previousKeys: [],
			}),
		).rejects.toThrow();
	});
});
