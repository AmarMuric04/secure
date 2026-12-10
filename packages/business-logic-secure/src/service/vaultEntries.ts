import { createRecordId, decryptEntry, encryptEntry } from "crypto-service";
import type { getVault } from "secure-service";
import { z } from "zod";

import { getKeyEpoch, getKeyForEpoch, getVaultKey } from "../vaultSession";
import { loadPasswordStrength } from "./passwordStrength";

const SEALED_FORMAT = 2 as const;

const optionalText = z
	.string()
	.nullish()
	.transform((value) => value ?? undefined);

const secretFieldsSchema = z.object({
	title: z.string(),
	username: optionalText,
	password: z.string(),
	url: optionalText,
	notes: optionalText,
	customFields: z
		.array(
			z.object({
				name: z.string(),
				value: z.string(),
				type: z.enum(["text", "password", "hidden"]),
			}),
		)
		.nullish()
		.transform((value) => value ?? undefined),
	totp: optionalText,
	passwordHistory: z
		.array(z.object({ password: z.string(), changedAt: z.string() }))
		.nullish()
		.transform((value) => value ?? []),
});

const sealedEntrySchema = secretFieldsSchema.extend({
	tags: z.array(z.string()),
	favorite: z.boolean(),
	isCompromised: z.boolean(),
	lastUsedAt: z.string().nullable(),
	passwordChangedAt: z.string().nullable(),
	requiresPasskey: z.boolean().catch(false),
});

const categoryDetailsSchema = z.object({
	name: z.string(),
	icon: z.string(),
	color: z.string(),
	isAutoNamed: z.boolean().catch(false),
	isPrivate: z.boolean().catch(false),
});

const toEntryContext = (id: string) => `sealed:entry:v2:${id}`;

const toCategoryContext = (id: string) => `sealed:category:v2:${id}`;

const openEntry = async ({
	vaultKey,
	entry,
	encryptedData,
	iv,
}: {
	vaultKey: CryptoKey;
	entry: Omit<
		Awaited<ReturnType<typeof getVault>>["passwords"][number],
		"encryptedData" | "iv"
	>;
	encryptedData: string;
	iv: string;
}) => {
	const {
		id,
		encryptionVersion,
		tags,
		favorite,
		isCompromised,
		lastUsedAt,
		passwordChangedAt,
	} = entry;

	if (encryptionVersion === SEALED_FORMAT) {
		return sealedEntrySchema.parse(
			await decryptEntry({
				vaultKey,
				encryptedData,
				iv,
				additionalData: toEntryContext(id),
			}),
		);
	}

	return {
		...secretFieldsSchema.parse(
			await decryptEntry({ vaultKey, encryptedData, iv }),
		),
		tags,
		favorite,
		isCompromised,
		lastUsedAt,
		passwordChangedAt,
		requiresPasskey: false,
	};
};

const openCategory = async ({
	vaultKey,
	category,
}: {
	vaultKey: CryptoKey;
	category: Awaited<ReturnType<typeof getVault>>["categories"][number];
}) => {
	const { encryptedData, iv, ...stored } = category;

	if (stored.encryptionVersion !== SEALED_FORMAT) {
		return { ...stored, isAutoNamed: false, isPrivate: false };
	}

	if (!encryptedData || !iv) {
		throw new Error("A category is missing its encrypted details");
	}

	return {
		...stored,
		...categoryDetailsSchema.parse(
			await decryptEntry({
				vaultKey,
				encryptedData,
				iv,
				additionalData: toCategoryContext(stored.id),
			}),
		),
	};
};

const countActivePasswords = (
	passwords: { password: string; deletedAt: string | null }[],
) => {
	const counts = new Map<string, number>();

	for (const entry of passwords) {
		if (!entry.deletedAt && entry.password) {
			counts.set(entry.password, (counts.get(entry.password) ?? 0) + 1);
		}
	}

	return counts;
};

const decryptVault = async (vault: Awaited<ReturnType<typeof getVault>>) => {
	const checkStrength = await loadPasswordStrength();
	const results = await Promise.allSettled(
		vault.passwords.map(async (entry) => {
			const { encryptedData, iv, ...stored } = entry;
			const opened = await openEntry({
				vaultKey: getKeyForEpoch(stored.keyEpoch),
				entry: stored,
				encryptedData,
				iv,
			});

			return {
				...stored,
				...opened,
				passwordStrength: checkStrength(opened.password).score,
			};
		}),
	);
	const passwords = results.flatMap((result) =>
		result.status === "fulfilled" ? [result.value] : [],
	);
	const undecryptable = vault.passwords.filter(
		(_, index) => results[index]?.status === "rejected",
	);

	if (vault.passwords.length > 0 && passwords.length === 0) {
		throw new Error(
			"None of your entries could be decrypted with this master password",
		);
	}

	const activePasswordCounts = countActivePasswords(passwords);
	const categoryResults = await Promise.allSettled(
		vault.categories.map(async (category) =>
			openCategory({
				vaultKey: getKeyForEpoch(category.keyEpoch),
				category,
			}),
		),
	);

	return {
		categories: categoryResults.flatMap((result) =>
			result.status === "fulfilled" ? [result.value] : [],
		),
		undecryptable,
		undecryptableCount: undecryptable.length,
		layout: vault.layout,
		passwords: passwords.map((entry) => ({
			...entry,
			isReused:
				!entry.deletedAt &&
				(activePasswordCounts.get(entry.password) ?? 0) > 1,
		})),
	};
};

const sealEntry = async ({
	id,
	entry,
	lastUsedAt,
	passwordChangedAt,
}: {
	id: string;
	entry: {
		title: string;
		username?: string;
		password: string;
		url?: string;
		notes?: string;
		customFields?: z.infer<typeof secretFieldsSchema>["customFields"];
		totp?: string;
		passwordHistory?: z.infer<typeof secretFieldsSchema>["passwordHistory"];
		categoryId: string | null;
		tags: string[];
		favorite: boolean;
		isCompromised: boolean;
		requiresPasskey: boolean;
	};
	lastUsedAt: string | null;
	passwordChangedAt: string | null;
}) => {
	const { encryptedData, iv } = await encryptEntry({
		vaultKey: getVaultKey(),
		entry: sealedEntrySchema.parse({
			...entry,
			lastUsedAt,
			passwordChangedAt,
		}),
		additionalData: toEntryContext(id),
	});

	return {
		id,
		encryptionVersion: SEALED_FORMAT,
		keyEpoch: getKeyEpoch(),
		encryptedData,
		iv,
		categoryId: entry.categoryId,
	};
};

const sealEntryCopy = async ({
	entryId,
	sealed,
	toTitle,
}: {
	entryId: string;
	sealed: {
		keyEpoch: number;
		encryptedData: string;
		iv: string;
		categoryId: string | null;
	};
	toTitle: (title: string) => string;
}) => {
	const opened = sealedEntrySchema.parse(
		await decryptEntry({
			vaultKey: getKeyForEpoch(sealed.keyEpoch),
			encryptedData: sealed.encryptedData,
			iv: sealed.iv,
			additionalData: toEntryContext(entryId),
		}),
	);

	return {
		title: opened.title,
		copy: await sealEntry({
			id: createRecordId(),
			entry: {
				...opened,
				title: toTitle(opened.title),
				categoryId: sealed.categoryId,
			},
			lastUsedAt: opened.lastUsedAt,
			passwordChangedAt: opened.passwordChangedAt,
		}),
	};
};

const sealCategory = async ({
	id,
	details,
}: {
	id: string;
	details: z.infer<typeof categoryDetailsSchema>;
}) => ({
	...(await encryptEntry({
		vaultKey: getVaultKey(),
		entry: categoryDetailsSchema.parse(details),
		additionalData: toCategoryContext(id),
	})),
	keyEpoch: getKeyEpoch(),
});

export {
	decryptVault,
	SEALED_FORMAT,
	sealCategory,
	sealEntry,
	sealEntryCopy,
	secretFieldsSchema,
};
