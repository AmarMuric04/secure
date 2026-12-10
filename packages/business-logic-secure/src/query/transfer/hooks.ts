import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createRecordId, openBackup, sealBackup } from "crypto-service";
import { createCategory, createPasswordEntries } from "secure-service";

import { REQUEST_BATCH_LIMITS, toSizedBatches } from "../../service/batches";
import {
	buildBackupPayload,
	readBackupEnvelope,
	readBackupPayload,
	toBackupEnvelope,
} from "../../service/vaultBackup";
import { sealCategory, sealEntry } from "../../service/vaultEntries";
import {
	listMissingCategories,
	toImportedEntry,
} from "../../service/vaultImport";
import { openWithPassword } from "../../service/vaultKeys";
import { fetchUnlockableVaultKeys } from "../vault/fetchLatestVaultKeys";

const WRONG_BACKUP_PASSWORD_MESSAGE = "That password does not open this backup";

const useImportEntries = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			entries,
			categories,
			categoryStyles,
		}: {
			entries: (Omit<
				Parameters<typeof sealEntry>[0]["entry"],
				"categoryId" | "isCompromised" | "requiresPasskey"
			> & { categoryName: string | null; requiresPasskey?: boolean })[];
			categories: { id: string; name: string }[];
			categoryStyles: {
				name: string;
				icon: string;
				color: string;
				isPrivate: boolean;
			}[];
		}) => {
			const createdCategories = await Promise.all(
				listMissingCategories({
					entries,
					categories,
					styles: categoryStyles,
				}).map(async ({ name, icon, color, isPrivate }) => {
					const id = createRecordId();

					await createCategory({
						id,
						encryptionVersion: 2,
						...(await sealCategory({
							id,
							details: {
								name,
								icon,
								color,
								isAutoNamed: false,
								isPrivate,
							},
						})),
					});

					return { id, name };
				}),
			);
			const allCategories = [...categories, ...createdCategories];
			const importedAt = new Date().toISOString();
			const sealed = await Promise.all(
				entries.map((entry) =>
					sealEntry({
						id: createRecordId(),
						entry: toImportedEntry({
							entry,
							categories: allCategories,
						}),
						lastUsedAt: null,
						passwordChangedAt: importedAt,
					}),
				),
			);
			let createdCount = 0;
			let skippedCount = 0;

			for (const batch of toSizedBatches({
				items: sealed,
				...REQUEST_BATCH_LIMITS,
			})) {
				const result = await createPasswordEntries(batch);

				createdCount += result.createdCount;
				skippedCount += result.skippedCount;
			}

			return { createdCount, skippedCount };
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["vault"] }),
	});
};

const useExportBackup = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			masterPassword,
			passwords,
			categories,
		}: {
			masterPassword: string;
		} & Parameters<typeof buildBackupPayload>[0]) => {
			await openWithPassword({
				password: masterPassword,
				keys: await fetchUnlockableVaultKeys(queryClient),
			});

			const sealed = await sealBackup({
				password: masterPassword,
				plaintext: JSON.stringify(
					buildBackupPayload({ passwords, categories }),
				),
			});

			return JSON.stringify(toBackupEnvelope(sealed));
		},
	});
};

const useOpenBackup = () =>
	useMutation({
		mutationFn: async ({
			fileText,
			password,
		}: {
			fileText: string;
			password: string;
		}) => {
			const envelope = readBackupEnvelope(fileText);
			const plaintext = await openBackup({
				password,
				iterations: envelope.kdf.iterations,
				salt: envelope.salt,
				iv: envelope.iv,
				ciphertext: envelope.ciphertext,
			}).catch(() => {
				throw new Error(WRONG_BACKUP_PASSWORD_MESSAGE);
			});

			return readBackupPayload(plaintext);
		},
	});

export { useExportBackup, useImportEntries, useOpenBackup };
