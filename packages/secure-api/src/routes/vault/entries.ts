import { z } from "zod";

import { CategoryModel, PasswordEntryModel, UserModel } from "../../db";
import { recordAudit } from "../../http/audit";
import {
	apiError,
	isDuplicateKeyError,
	notFound,
	revisionConflict,
} from "../../http/errors";
import { factory } from "../../http/factory";
import { assertKnownEpoch } from "../../http/keyEpoch";
import { enforceQuota } from "../../http/quota";
import { readBody, readQuery } from "../../http/request";
import { matchRevision } from "../../http/revision";
import {
	bulkPasswordEntriesBodySchema,
	entryMovesBodySchema,
	objectIdSchema,
	passwordEntryCreateBodySchema,
	passwordEntryUpdateBodySchema,
	payloadChangesBodySchema,
	revisionSchema,
} from "../../http/schemas";
import { toCategory, toPasswordEntry } from "../../http/serializers";
import {
	assertSealedAccount,
	PLAINTEXT_ENTRY_COLUMNS,
	SEALED_FORMAT,
} from "../../http/vaultFormat";

const TRASH_RETENTION_MS = 30 * 24 * 60 * 60 * 1_000;

const purgeExpiredTrash = (userId: string) =>
	PasswordEntryModel.deleteMany({
		userId,
		deletedAt: { $lt: new Date(Date.now() - TRASH_RETENTION_MS) },
	});

const assertOwnedCategory = async ({
	userId,
	categoryId,
}: {
	userId: string;
	categoryId: string | null;
}) => {
	if (
		categoryId &&
		!(await CategoryModel.exists({ _id: categoryId, userId }))
	) {
		throw apiError({
			status: 400,
			code: "INVALID_CATEGORY",
			message: "Category not found",
		});
	}
};

const assertOwnedCategories = async ({
	userId,
	categoryIds,
}: {
	userId: string;
	categoryIds: (string | null)[];
}) => {
	const uniqueIds = [
		...new Set(
			categoryIds.filter(
				(categoryId): categoryId is string => !!categoryId,
			),
		),
	];
	const ownedCount = await CategoryModel.countDocuments({
		_id: { $in: uniqueIds },
		userId,
	});

	if (ownedCount !== uniqueIds.length) {
		throw apiError({
			status: 400,
			code: "INVALID_CATEGORY",
			message: "Category not found",
		});
	}
};

const NEXT_REVISION = { revision: 1 };

const assertEntryWrite = ({
	auth,
	keyEpoch,
}: {
	auth: {
		minClientVersion: number;
		keyEpoch: number;
		previousKeyEpochs: number[];
	};
	keyEpoch?: number;
}) => {
	assertSealedAccount(auth.minClientVersion);
	assertKnownEpoch({ auth, keyEpoch });
};

const toStoredEntry = ({
	userId,
	entry: { id, encryptedData, iv, categoryId, keyEpoch },
}: {
	userId: string;
	entry: z.infer<typeof passwordEntryCreateBodySchema>;
}) => ({
	_id: id,
	userId,
	encryptedData,
	iv,
	categoryId: categoryId ?? undefined,
	encryptionVersion: SEALED_FORMAT,
	keyEpoch: keyEpoch ?? 0,
});

const toEntryUpdate = ({
	encryptedData,
	iv,
	categoryId,
	keyEpoch,
}: z.infer<typeof passwordEntryUpdateBodySchema>) => ({
	$inc: NEXT_REVISION,
	$set: {
		...(categoryId ? { categoryId } : {}),
		encryptedData,
		iv,
		encryptionVersion: SEALED_FORMAT,
		keyEpoch: keyEpoch ?? 0,
	},
	$unset: {
		...(categoryId ? {} : { categoryId: "" }),
		...PLAINTEXT_ENTRY_COLUMNS,
	},
});

const insertEntries = async (entries: ReturnType<typeof toStoredEntry>[]) => {
	try {
		const created = await PasswordEntryModel.insertMany(entries, {
			ordered: false,
		});

		return { createdCount: created.length, skippedCount: 0 };
	} catch (error) {
		if (!isDuplicateKeyError(error) || !("insertedDocs" in error)) {
			throw error;
		}

		const createdCount = Array.isArray(error.insertedDocs)
			? error.insertedDocs.length
			: 0;

		return { createdCount, skippedCount: entries.length - createdCount };
	}
};

const readEntryId = (id: string) => {
	const result = objectIdSchema.safeParse(id);

	if (!result.success) {
		throw notFound("Password entry not found");
	}

	return result.data;
};

const entryRoutes = factory
	.createApp()
	.get("/", async (context) => {
		const { includeDeleted } = readQuery({
			context,
			schema: z.object({
				includeDeleted: z.enum(["true", "false"]).optional(),
			}),
		});
		const { userId } = context.var.auth;

		await purgeExpiredTrash(userId);

		const [entries, categories, user] = await Promise.all([
			PasswordEntryModel.find(
				includeDeleted === "true"
					? { userId }
					: { userId, deletedAt: null },
			)
				.sort({ updatedAt: -1 })
				.lean(),
			CategoryModel.find({ userId }).sort({ order: 1 }).lean(),
			UserModel.findById(userId, { homeLayout: 1 }).lean(),
		]);

		return context.json({
			passwords: entries.map(toPasswordEntry),
			categories: categories.map(toCategory),
			layout: Object.fromEntries(Object.entries(user?.homeLayout ?? {})),
		});
	})
	.post("/passwords/bulk", async (context) => {
		const { entries } = await readBody({
			context,
			schema: bulkPasswordEntriesBodySchema,
		});
		const { auth } = context.var;
		const { userId } = auth;

		for (const entry of entries) {
			assertEntryWrite({ auth, keyEpoch: entry.keyEpoch });
		}

		await assertOwnedCategories({
			userId,
			categoryIds: entries.map(({ categoryId }) => categoryId),
		});

		await enforceQuota({
			resource: "passwords",
			userId,
			adding: entries.length,
		});

		const { createdCount, skippedCount } = await insertEntries(
			entries.map((entry) => toStoredEntry({ userId, entry })),
		);

		await recordAudit({
			context,
			userId,
			action: "password_created",
			resourceType: "password",
			metadata: { count: createdCount, source: "import" },
		});

		return context.json({ createdCount, skippedCount }, 201);
	})
	.post("/passwords", async (context) => {
		const body = await readBody({
			context,
			schema: passwordEntryCreateBodySchema,
		});
		const { auth } = context.var;
		const { userId } = auth;

		assertEntryWrite({ auth, keyEpoch: body.keyEpoch });
		await assertOwnedCategory({ userId, categoryId: body.categoryId });
		await enforceQuota({ resource: "passwords", userId, adding: 1 });

		const entry = await PasswordEntryModel.create(
			toStoredEntry({ userId, entry: body }),
		).catch((error: unknown) => {
			if (isDuplicateKeyError(error)) {
				throw apiError({
					status: 409,
					code: "ID_TAKEN",
					message: "An entry with this id already exists",
				});
			}

			throw error;
		});

		await recordAudit({
			context,
			userId,
			action: "password_created",
			resourceType: "password",
			resourceId: entry._id.toString(),
		});

		return context.json({ password: toPasswordEntry(entry) }, 201);
	})
	.put("/passwords/:id", async (context) => {
		const id = readEntryId(context.req.param("id"));
		const body = await readBody({
			context,
			schema: passwordEntryUpdateBodySchema,
		});
		const { auth } = context.var;
		const { userId } = auth;

		assertEntryWrite({ auth, keyEpoch: body.keyEpoch });
		await assertOwnedCategory({ userId, categoryId: body.categoryId });

		const entry = await PasswordEntryModel.findOneAndUpdate(
			{
				_id: id,
				userId,
				deletedAt: null,
				...matchRevision(body.expectedRevision),
			},
			toEntryUpdate(body),
			{ returnDocument: "after" },
		).lean();

		if (!entry) {
			throw (await PasswordEntryModel.exists({
				_id: id,
				userId,
				deletedAt: null,
			}))
				? revisionConflict()
				: notFound("Password entry not found");
		}

		await recordAudit({
			context,
			userId,
			action: "password_updated",
			resourceType: "password",
			resourceId: id,
		});

		return context.json({ password: toPasswordEntry(entry) });
	})
	.delete("/passwords/:id", async (context) => {
		const id = readEntryId(context.req.param("id"));
		const { permanent, expectedRevision } = readQuery({
			context,
			schema: z.object({
				permanent: z.enum(["true", "false"]).optional(),
				expectedRevision: z.coerce
					.number()
					.pipe(revisionSchema)
					.optional(),
			}),
		});
		const { userId } = context.var.auth;
		const isPermanent = permanent === "true";
		const { matchedCount } = isPermanent
			? await PasswordEntryModel.deleteOne({ _id: id, userId }).then(
					({ deletedCount }) => ({ matchedCount: deletedCount }),
				)
			: await PasswordEntryModel.updateOne(
					{
						_id: id,
						userId,
						deletedAt: null,
						...matchRevision(expectedRevision),
					},
					{ $set: { deletedAt: new Date() }, $inc: NEXT_REVISION },
				);

		if (matchedCount === 0) {
			throw !isPermanent &&
				expectedRevision !== undefined &&
				(await PasswordEntryModel.exists({
					_id: id,
					userId,
					deletedAt: null,
				}))
				? revisionConflict()
				: notFound("Password entry not found");
		}

		await recordAudit({
			context,
			userId,
			action: "password_deleted",
			resourceType: "password",
			resourceId: id,
			metadata: { permanent: isPermanent },
		});

		return context.body(null, 204);
	})
	.patch("/passwords/payload", async (context) => {
		const { changes } = await readBody({
			context,
			schema: payloadChangesBodySchema,
		});
		const { auth } = context.var;
		const { userId, minClientVersion } = auth;

		assertSealedAccount(minClientVersion);

		for (const { keyEpoch } of changes) {
			assertKnownEpoch({ auth, keyEpoch });
		}

		const { modifiedCount } = await PasswordEntryModel.bulkWrite(
			changes.map(
				({ id, expectedRevision, encryptedData, iv, keyEpoch }) => ({
					updateOne: {
						filter: {
							_id: id,
							userId,
							encryptionVersion: SEALED_FORMAT,
							...matchRevision(expectedRevision),
						},
						update: {
							$set: {
								encryptedData,
								iv,
								keyEpoch: keyEpoch ?? 0,
							},
							$inc: NEXT_REVISION,
						},
						timestamps: false,
					},
				}),
			),
		);

		return context.json({
			updatedCount: modifiedCount,
			skippedCount: changes.length - modifiedCount,
		});
	})
	.patch("/passwords/category", async (context) => {
		const { changes } = await readBody({
			context,
			schema: entryMovesBodySchema,
		});
		const { auth } = context.var;
		const { userId, minClientVersion } = auth;

		assertSealedAccount(minClientVersion);

		for (const { keyEpoch } of changes) {
			assertKnownEpoch({ auth, keyEpoch });
		}

		await assertOwnedCategories({
			userId,
			categoryIds: changes.map(({ categoryId }) => categoryId),
		});

		const { modifiedCount } = await PasswordEntryModel.bulkWrite(
			changes.map(
				({
					id,
					expectedRevision,
					encryptedData,
					iv,
					keyEpoch,
					categoryId,
				}) => ({
					updateOne: {
						filter: {
							_id: id,
							userId,
							deletedAt: null,
							encryptionVersion: SEALED_FORMAT,
							...matchRevision(expectedRevision),
						},
						update: {
							$set: {
								encryptedData,
								iv,
								keyEpoch: keyEpoch ?? 0,
								...(categoryId ? { categoryId } : {}),
							},
							...(categoryId
								? {}
								: { $unset: { categoryId: "" } }),
							$inc: NEXT_REVISION,
						},
					},
				}),
			),
		);

		await recordAudit({
			context,
			userId,
			action: "password_updated",
			resourceType: "password",
			metadata: { count: modifiedCount, source: "move" },
		});

		const stored = await PasswordEntryModel.find(
			{ _id: { $in: changes.map(({ id }) => id) }, userId },
			{ revision: 1, updatedAt: 1 },
		).lean();

		return context.json({
			updatedCount: modifiedCount,
			skippedCount: changes.length - modifiedCount,
			entries: stored.map(({ _id, revision, updatedAt }) => ({
				id: _id.toString(),
				revision,
				updatedAt: updatedAt.toISOString(),
			})),
		});
	})
	.post("/passwords/:id/restore", async (context) => {
		const id = readEntryId(context.req.param("id"));
		const { userId } = context.var.auth;
		const entry = await PasswordEntryModel.findOneAndUpdate(
			{ _id: id, userId, deletedAt: { $ne: null } },
			{ $unset: { deletedAt: "" }, $inc: NEXT_REVISION },
			{ returnDocument: "after" },
		).lean();

		if (!entry) {
			throw notFound("Password entry not found in trash");
		}

		await recordAudit({
			context,
			userId,
			action: "password_restored",
			resourceType: "password",
			resourceId: id,
		});

		return context.json({ password: toPasswordEntry(entry) });
	});

export { entryRoutes };
