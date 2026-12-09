import { beforeEach, describe, expect, test } from "bun:test";
import { createRecordId, decryptEntry, encryptEntry } from "crypto-service";

import {
	decryptVault,
	sealCategory,
	sealEntry,
} from "../src/service/vaultEntries";
import { buildFormatMigration } from "../src/service/vaultFormat";
import { getVaultKey, openVault } from "../src/vaultSession";

const NOW = "2026-12-08T10:00:00.000Z";

const FIELDS = {
	title: "Mail",
	username: "me@example.com",
	password: "correct horse battery staple",
	categoryId: null,
	tags: ["work"],
	favorite: true,
	isCompromised: false,
	requiresPasskey: false,
};

const toStoredEntry = ({
	id,
	encryptionVersion,
	keyEpoch = 0,
	encryptedData,
	iv,
}: {
	id: string;
	encryptionVersion: number;
	keyEpoch?: number;
	encryptedData: string;
	iv: string;
}) => ({
	id,
	revision: 3,
	encryptionVersion,
	keyEpoch,
	encryptedData,
	iv,
	categoryId: null,
	tags: encryptionVersion === 1 ? ["legacy"] : [],
	favorite: false,
	passwordStrength: 0,
	isCompromised: false,
	isReused: false,
	createdAt: NOW,
	updatedAt: NOW,
	lastUsedAt: null,
	passwordChangedAt: encryptionVersion === 1 ? NOW : null,
	deletedAt: null,
});

const toStoredCategory = ({
	id,
	encryptionVersion,
	keyEpoch = 0,
	encryptedData = null,
	iv = null,
}: {
	id: string;
	encryptionVersion: number;
	keyEpoch?: number;
	encryptedData?: string | null;
	iv?: string | null;
}) => ({
	id,
	revision: 0,
	encryptionVersion,
	keyEpoch,
	encryptedData,
	iv,
	name: encryptionVersion === 1 ? "Finance" : "",
	icon: "💳",
	color: "#10B981",
	order: 0,
	isDefault: false,
	isLocked: false,
	createdAt: NOW,
	updatedAt: NOW,
});

const sealLegacyEntry = async () => {
	const { encryptedData, iv } = await encryptEntry({
		vaultKey: getVaultKey(),
		entry: { title: "Bank", password: "hunter2-but-longer" },
	});

	return toStoredEntry({
		id: createRecordId(),
		encryptionVersion: 1,
		encryptedData,
		iv,
	});
};

const sealCurrentEntry = async (id: string) =>
	toStoredEntry(
		await sealEntry({
			id,
			entry: FIELDS,
			lastUsedAt: null,
			passwordChangedAt: NOW,
		}),
	);

beforeEach(async () => {
	openVault({
		vaultKey: await crypto.subtle.generateKey(
			{ name: "AES-GCM", length: 256 },
			false,
			["encrypt", "decrypt"],
		),
		keyEpoch: 0,
		previousKeys: [],
	});
});

describe("binding ciphertext to its record", () => {
	test("opens only under the same id and record type", async () => {
		const vaultKey = getVaultKey();
		const id = createRecordId();
		const sealed = await encryptEntry({
			vaultKey,
			entry: { secret: true },
			additionalData: `sealed:entry:v2:${id}`,
		});
		const open = (additionalData?: string) =>
			decryptEntry({ vaultKey, ...sealed, additionalData });

		expect(await open(`sealed:entry:v2:${id}`)).toEqual({ secret: true });
		await expect(
			open(`sealed:entry:v2:${createRecordId()}`),
		).rejects.toThrow();
		await expect(open(`sealed:category:v2:${id}`)).rejects.toThrow();
		await expect(open()).rejects.toThrow();
	});

	test("record ids look like database ids and don't repeat", () => {
		const ids = new Set(Array.from({ length: 1_000 }, createRecordId));

		expect(ids.size).toBe(1_000);

		for (const id of ids) {
			expect(id).toMatch(/^[\da-f]{24}$/);
		}
	});
});

describe("decrypting a vault in both formats", () => {
	test("reads metadata from the payload for new entries and from columns for old ones", async () => {
		const legacy = await sealLegacyEntry();
		const current = await sealCurrentEntry(createRecordId());
		const categoryId = createRecordId();
		const category = toStoredCategory({
			id: categoryId,
			encryptionVersion: 2,
			...(await sealCategory({
				id: categoryId,
				details: {
					name: "Private",
					icon: "🔒",
					color: "#000000",
					isAutoNamed: false,
					isPrivate: true,
				},
			})),
		});
		const vault = await decryptVault({
			passwords: [legacy, current],
			categories: [category],
			layout: {},
		});
		const [openedLegacy, openedCurrent] = vault.passwords;

		expect(openedLegacy?.tags).toEqual(["legacy"]);
		expect(openedLegacy?.passwordChangedAt).toBe(NOW);
		expect(openedCurrent?.title).toBe("Mail");
		expect(openedCurrent?.tags).toEqual(["work"]);
		expect(openedCurrent?.favorite).toBe(true);
		expect(openedCurrent?.passwordChangedAt).toBe(NOW);
		expect(vault.categories[0]?.name).toBe("Private");
		expect(vault.categories[0]?.isPrivate).toBe(true);
	});

	test("an entry moved under another id can't be opened", async () => {
		const original = await sealCurrentEntry(createRecordId());
		const decoy = await sealCurrentEntry(createRecordId());
		const swapped = { ...original, id: decoy.id };
		const vault = await decryptVault({
			passwords: [decoy, swapped],
			categories: [],
			layout: {},
		});

		expect(vault.passwords).toHaveLength(1);
		expect(vault.undecryptableCount).toBe(1);
	});
});

describe("moving a vault to the new format", () => {
	test("re-seals only old records and keeps their metadata", async () => {
		const legacy = await sealLegacyEntry();
		const current = await sealCurrentEntry(createRecordId());
		const legacyCategory = toStoredCategory({
			id: createRecordId(),
			encryptionVersion: 1,
		});
		const vault = await decryptVault({
			passwords: [legacy, current],
			categories: [legacyCategory],
			layout: {},
		});
		const batches = await buildFormatMigration(vault);
		const entries = batches.flatMap((batch) => batch.entries);
		const categories = batches.flatMap((batch) => batch.categories);

		expect(entries.map(({ id }) => id)).toEqual([legacy.id]);
		expect(entries[0]?.expectedRevision).toBe(3);
		expect(categories.map(({ id }) => id)).toEqual([legacyCategory.id]);

		const [migrated] = entries;

		if (!migrated) {
			throw new Error("Expected a migrated entry");
		}

		const reopened = await decryptVault({
			passwords: [
				toStoredEntry({
					id: migrated.id,
					encryptionVersion: 2,
					encryptedData: migrated.encryptedData,
					iv: migrated.iv,
				}),
			],
			categories: [],
			layout: {},
		});

		expect(reopened.passwords[0]?.title).toBe("Bank");
		expect(reopened.passwords[0]?.tags).toEqual(["legacy"]);
		expect(reopened.passwords[0]?.passwordChangedAt).toBe(NOW);
	});
});

describe("a category that can't be opened", () => {
	test("doesn't stop the rest of the vault from opening", async () => {
		const entry = await sealCurrentEntry(createRecordId());
		const vault = await decryptVault({
			passwords: [entry],
			categories: [
				toStoredCategory({
					id: createRecordId(),
					encryptionVersion: 2,
				}),
				toStoredCategory({
					id: createRecordId(),
					encryptionVersion: 1,
				}),
			],
			layout: {},
		});

		expect(vault.passwords).toHaveLength(1);
		expect(vault.categories.map(({ name }) => name)).toEqual(["Finance"]);
	});
});
