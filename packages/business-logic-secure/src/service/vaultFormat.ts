import { REQUEST_BATCH_LIMITS, toSizedBatches } from "./batches";
import {
	type decryptVault,
	SEALED_FORMAT,
	sealCategory,
	sealEntry,
} from "./vaultEntries";

const resealEntry = async (
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
) => {
	const { encryptedData, iv } = await sealEntry({
		id: entry.id,
		entry,
		lastUsedAt: entry.lastUsedAt,
		passwordChangedAt: entry.passwordChangedAt,
	});

	return {
		id: entry.id,
		expectedRevision: entry.revision,
		encryptedData,
		iv,
	};
};

const buildFormatMigration = async (
	vault: Awaited<ReturnType<typeof decryptVault>>,
) => {
	const [entries, categories] = await Promise.all([
		Promise.all(
			vault.passwords
				.filter((entry) => entry.encryptionVersion !== SEALED_FORMAT)
				.map(resealEntry),
		),
		Promise.all(
			vault.categories
				.filter(
					(category) => category.encryptionVersion !== SEALED_FORMAT,
				)
				.map(async ({ id, revision, name, icon, color }) => ({
					id,
					expectedRevision: revision,
					...(await sealCategory({
						id,
						details: { name, icon, color },
					})),
				})),
		),
	]);

	return [
		...(categories.length > 0 ? [{ entries: [], categories }] : []),
		...toSizedBatches({ items: entries, ...REQUEST_BATCH_LIMITS }).map(
			(batch) => ({ entries: batch, categories: [] }),
		),
	];
};

export { buildFormatMigration, resealEntry };
