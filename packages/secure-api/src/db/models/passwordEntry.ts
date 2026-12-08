import { Schema } from "mongoose";

import { defineModel } from "../defineModel";

const passwordEntrySchema = new Schema(
	{
		userId: { type: String, required: true },
		encryptedData: { type: String, required: true },
		iv: { type: String, required: true },
		categoryId: { type: String },
		tags: { type: [String], default: undefined },
		favorite: { type: Boolean },
		passwordStrength: { type: Number, enum: [0, 1, 2, 3, 4] },
		isCompromised: { type: Boolean },
		isReused: { type: Boolean },
		lastUsedAt: { type: Date },
		passwordChangedAt: { type: Date },
		deletedAt: { type: Date },
		encryptionVersion: { type: Number, default: 1 },
		keyEpoch: { type: Number, default: 0 },
		revision: { type: Number, default: 0 },
	},
	{ timestamps: true },
);

passwordEntrySchema.index({ userId: 1, deletedAt: 1 });
passwordEntrySchema.index({ userId: 1, categoryId: 1 });

const PasswordEntryModel = defineModel({
	name: "PasswordEntry",
	schema: passwordEntrySchema,
});

export { PasswordEntryModel };
