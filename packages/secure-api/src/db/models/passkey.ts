import { Schema } from "mongoose";

import { defineModel } from "../defineModel";

const passkeySchema = new Schema(
	{
		userId: { type: String, required: true },
		credentialId: { type: String, required: true, unique: true },
		publicKey: { type: String, required: true },
		counter: { type: Number, default: 0 },
		transports: { type: [String], default: [] },
		name: { type: String, required: true, trim: true },
		lastUsedAt: { type: Date },
	},
	{ timestamps: { createdAt: true, updatedAt: false } },
);

passkeySchema.index({ userId: 1 });

const passkeyRegistrationSchema = new Schema({
	userId: { type: String, required: true, unique: true },
	challenge: { type: String, required: true },
	expiresAt: { type: Date, required: true },
});

passkeyRegistrationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PasskeyModel = defineModel({ name: "Passkey", schema: passkeySchema });
const PasskeyRegistrationModel = defineModel({
	name: "PasskeyRegistration",
	schema: passkeyRegistrationSchema,
});

export { PasskeyModel, PasskeyRegistrationModel };
