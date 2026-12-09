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
	keyEpochSchema,
	objectIdSchema,
	payloadSchema,
	recordIdSchema,
	revisionSchema,
	sealedFormatSchema,
} from "../../http/schemas";
import { toCategory } from "../../http/serializers";
import {
	assertSealedAccount,
	PLAINTEXT_CATEGORY_COLUMNS,
	SEALED_FORMAT,
} from "../../http/vaultFormat";

const orderSchema = z.int().min(0);

const categoryCreateBodySchema = z.object({
	...sealedFormatSchema,
	...payloadSchema,
	id: recordIdSchema,
	keyEpoch: keyEpochSchema.optional(),
});

const categoryUpdateBodySchema = z.object({
	...sealedFormatSchema,
	payload: z
		.object({ ...payloadSchema, keyEpoch: keyEpochSchema.optional() })
		.optional(),
	order: orderSchema.optional(),
	expectedRevision: revisionSchema,
});

const toStoredCategory = ({
	id,
	encryptedData,
	iv,
	keyEpoch,
}: z.infer<typeof categoryCreateBodySchema>) => ({
	_id: id,
	encryptedData,
	iv,
	encryptionVersion: SEALED_FORMAT,
	keyEpoch: keyEpoch ?? 0,
});

const toCategoryUpdate = ({
	payload,
	order,
}: z.infer<typeof categoryUpdateBodySchema>) => {
	const orderUpdate = order === undefined ? {} : { order };

	if (!payload) {
		return {
			filter: { encryptionVersion: SEALED_FORMAT },
			update: { $set: orderUpdate, $inc: { revision: 1 } },
		};
	}

	const { encryptedData, iv, keyEpoch } = payload;

	return {
		filter: {},
		update: {
			$set: {
				encryptedData,
				iv,
				keyEpoch: keyEpoch ?? 0,
				...orderUpdate,
				encryptionVersion: SEALED_FORMAT,
			},
			$unset: PLAINTEXT_CATEGORY_COLUMNS,
			$inc: { revision: 1 },
		},
	};
};

const readCategoryId = (id: string) => {
	const result = objectIdSchema.safeParse(id);

	if (!result.success) {
		throw notFound("Category not found");
	}

	return result.data;
};

const findEditableCategory = async ({
	id,
	userId,
}: {
	id: string;
	userId: string;
}) => {
	const category = await CategoryModel.findOne({ _id: id, userId }).lean();

	if (!category) {
		throw notFound("Category not found");
	}

	if (category.isLocked) {
		throw apiError({
			status: 403,
			code: "LOCKED",
			message: "This category cannot be changed",
		});
	}

	return category;
};

const categoryRoutes = factory
	.createApp()
	.post("/", async (context) => {
		const body = await readBody({
			context,
			schema: categoryCreateBodySchema,
		});
		const { auth } = context.var;
		const { userId, minClientVersion } = auth;

		assertSealedAccount(minClientVersion);
		assertKnownEpoch({ auth, keyEpoch: body.keyEpoch });
		await enforceQuota({ resource: "categories", userId, adding: 1 });

		const lastCategory = await CategoryModel.findOne({ userId })
			.sort({ order: -1 })
			.select("order")
			.lean();
		const category = await CategoryModel.create({
			...toStoredCategory(body),
			userId,
			order: (lastCategory?.order ?? -1) + 1,
		}).catch((error: unknown) => {
			if (isDuplicateKeyError(error)) {
				throw apiError({
					status: 409,
					code: "ID_TAKEN",
					message: "A category with this id already exists",
				});
			}

			throw error;
		});

		return context.json({ category: toCategory(category) }, 201);
	})
	.put("/:id", async (context) => {
		const id = readCategoryId(context.req.param("id"));
		const body = await readBody({
			context,
			schema: categoryUpdateBodySchema,
		});
		const { expectedRevision, payload } = body;
		const { auth } = context.var;
		const { userId, minClientVersion } = auth;

		assertSealedAccount(minClientVersion);

		if (payload) {
			assertKnownEpoch({ auth, keyEpoch: payload.keyEpoch });
		}

		await findEditableCategory({ id, userId });

		const { filter, update } = toCategoryUpdate(body);
		const category = await CategoryModel.findOneAndUpdate(
			{
				...filter,
				_id: id,
				userId,
				...matchRevision(expectedRevision),
			},
			update,
			{ returnDocument: "after" },
		).lean();

		if (!category) {
			throw revisionConflict();
		}

		return context.json({ category: toCategory(category) });
	})
	.delete("/:id", async (context) => {
		const id = readCategoryId(context.req.param("id"));
		const { moveTo } = readQuery({
			context,
			schema: z.object({ moveTo: objectIdSchema.optional() }),
		});
		const { userId } = context.var.auth;
		const category = await findEditableCategory({ id, userId });

		if (category.isDefault) {
			throw apiError({
				status: 403,
				code: "LOCKED",
				message: "Default categories cannot be deleted",
			});
		}

		if (
			moveTo &&
			(moveTo === id ||
				!(await CategoryModel.exists({ _id: moveTo, userId })))
		) {
			throw apiError({
				status: 400,
				code: "INVALID_CATEGORY",
				message: "Target category not found",
			});
		}

		await PasswordEntryModel.updateMany(
			{ userId, categoryId: id },
			moveTo
				? { $set: { categoryId: moveTo }, $inc: { revision: 1 } }
				: { $unset: { categoryId: "" }, $inc: { revision: 1 } },
		);
		await CategoryModel.deleteOne({ _id: id, userId });
		await UserModel.updateOne(
			{ _id: userId },
			{ $unset: { [`homeLayout.${id}`]: "" } },
		);
		await recordAudit({
			context,
			userId,
			action: "category_deleted",
			resourceType: "category",
			resourceId: id,
		});

		return context.body(null, 204);
	});

export { categoryRoutes };
