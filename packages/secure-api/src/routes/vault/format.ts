import { CategoryModel, PasswordEntryModel, UserModel } from "../../db";
import { recordAudit } from "../../http/audit";
import {
	CLIENT_VERSION_HEADER,
	readClientVersion,
} from "../../http/clientVersion";
import { apiError } from "../../http/errors";
import { factory } from "../../http/factory";
import { assertCurrentEpoch, matchStaleEpoch } from "../../http/keyEpoch";
import { readBody } from "../../http/request";
import { matchRevision } from "../../http/revision";
import { migrationBodySchema } from "../../http/schemas";
import {
	assertSealedAccount,
	NOT_SEALED,
	PLAINTEXT_CATEGORY_COLUMNS,
	PLAINTEXT_ENTRY_COLUMNS,
	SEALED_FORMAT,
} from "../../http/vaultFormat";

const toMigrationWrites = ({
	userId,
	keyEpoch,
	changes,
	plaintextColumns,
}: {
	userId: string;
	keyEpoch: number;
	changes: {
		id: string;
		expectedRevision: number;
		encryptedData: string;
		iv: string;
	}[];
	plaintextColumns: Record<string, string>;
}) =>
	changes.map(({ id, expectedRevision, encryptedData, iv }) => ({
		updateOne: {
			filter: {
				_id: id,
				userId,
				$or: [NOT_SEALED, matchStaleEpoch(keyEpoch)],
				...matchRevision(expectedRevision),
			},
			update: {
				$set: {
					encryptedData,
					iv,
					encryptionVersion: SEALED_FORMAT,
					keyEpoch,
				},
				$unset: plaintextColumns,
				$inc: { revision: 1 },
			},
			timestamps: false,
		},
	}));

const formatRoutes = factory
	.createApp()
	.post("/claim", async (context) => {
		if (
			readClientVersion(context.req.header(CLIENT_VERSION_HEADER)) <
			SEALED_FORMAT
		) {
			throw apiError({
				status: 409,
				code: "CLIENT_OUTDATED",
				message: "Tessera was updated. Reload the page to continue.",
			});
		}

		const { userId, minClientVersion } = context.var.auth;

		if (minClientVersion < SEALED_FORMAT) {
			await UserModel.updateOne(
				{ _id: userId },
				{ $max: { minClientVersion: SEALED_FORMAT } },
			);
			await recordAudit({
				context,
				userId,
				action: "vault_format_upgraded",
				resourceType: "user",
				resourceId: userId,
			});
		}

		return context.body(null, 204);
	})
	.post("/migrate", async (context) => {
		const { entries, categories } = await readBody({
			context,
			schema: migrationBodySchema,
		});
		const { auth } = context.var;
		const { userId, keyEpoch, minClientVersion } = auth;

		assertSealedAccount(minClientVersion);

		for (const change of [...entries, ...categories]) {
			assertCurrentEpoch({ auth, keyEpoch: change.keyEpoch });
		}

		const entryWrites = toMigrationWrites({
			userId,
			keyEpoch,
			changes: entries,
			plaintextColumns: PLAINTEXT_ENTRY_COLUMNS,
		});
		const categoryWrites = toMigrationWrites({
			userId,
			keyEpoch,
			changes: categories,
			plaintextColumns: PLAINTEXT_CATEGORY_COLUMNS,
		});
		const [entryResult, categoryResult] = await Promise.all([
			entryWrites.length > 0
				? PasswordEntryModel.bulkWrite(entryWrites)
				: null,
			categoryWrites.length > 0
				? CategoryModel.bulkWrite(categoryWrites)
				: null,
		]);
		const migratedCount =
			(entryResult?.modifiedCount ?? 0) +
			(categoryResult?.modifiedCount ?? 0);

		return context.json({
			migratedCount,
			skippedCount: entries.length + categories.length - migratedCount,
		});
	});

export { formatRoutes };
