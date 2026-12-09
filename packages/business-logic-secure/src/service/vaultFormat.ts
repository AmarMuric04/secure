import { getKeyEpoch } from "../vaultSession";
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
	const { encryptedData, iv, keyEpoch } = await sealEntry({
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
		keyEpoch,
	};
};

const isOutdated = (record: { encryptionVersion: number; keyEpoch: number }) =>
	record.encryptionVersion !== SEALED_FORMAT ||
	record.keyEpoch !== getKeyEpoch();

const buildFormatMigration = async (
	vault: Awaited<ReturnType<typeof decryptVault>>,
) => {
	const [entries, categories] = await Promise.all([
		Promise.all(vault.passwords.filter(isOutdated).map(resealEntry)),
		Promise.all(
			vault.categories
				.filter(isOutdated)
				.map(
					async ({
						id,
						revision,
						name,
						icon,
						color,
						isAutoNamed,
						isPrivate,
					}) => ({
						id,
						expectedRevision: revision,
						...(await sealCategory({
							id,
							details: {
								name,
								icon,
								color,
								isAutoNamed,
								isPrivate,
							},
						})),
					}),
				),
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
