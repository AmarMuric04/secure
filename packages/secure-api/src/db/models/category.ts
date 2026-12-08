import { Schema } from "mongoose";

import { defineModel } from "../defineModel";

const categorySchema = new Schema(
	{
		userId: { type: String, required: true },
		name: { type: String, trim: true },
		icon: { type: String },
		color: { type: String },
		encryptedData: { type: String },
		iv: { type: String },
		parentId: { type: String },
		order: { type: Number, default: 0 },
		isDefault: { type: Boolean, default: false },
		isLocked: { type: Boolean, default: false },
		encryptionVersion: { type: Number, default: 1 },
		keyEpoch: { type: Number, default: 0 },
		revision: { type: Number, default: 0 },
	},
	{ timestamps: true },
);

categorySchema.index({ userId: 1, order: 1 });

const CategoryModel = defineModel({ name: "Category", schema: categorySchema });

export { CategoryModel };
