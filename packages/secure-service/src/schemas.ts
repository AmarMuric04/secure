import { z } from "zod";

const settingsSchema = z.object({
	theme: z.enum(["light", "dark", "system"]).catch("system"),
	autoLockMinutes: z.number().catch(15),
	clearClipboardSeconds: z.number().catch(30),
	showPasswordStrength: z.boolean().catch(true),
	emailOnNewLogin: z.boolean().catch(true),
	emailOnPasswordChange: z.boolean().catch(true),
	emailSecurityAlerts: z.boolean().catch(true),
	defaultView: z.enum(["grid", "list"]).catch("grid"),
	defaultSort: z.enum(["name", "updated", "created"]).catch("name"),
	showFavicons: z.boolean().catch(false),
	passwordMaxAgeDays: z.number().catch(90),
	requirePasskeyToReveal: z.boolean().catch(false),
	vaultLayout: z.enum(["list", "home"]).catch("list"),
	passkeyGraceMinutes: z.number().catch(5),
});

const userSchema = z.object({
	id: z.string(),
	email: z.string(),
	emailVerified: z.boolean(),
	name: z.string().nullable(),
	avatarUrl: z.string().nullable(),
	authProvider: z.enum(["credentials", "google"]),
	mfaEnabled: z.boolean(),
	hasAuthenticatorApp: z.boolean(),
	settings: settingsSchema,
	createdAt: z.string(),
});

const userResponseSchema = z.object({ user: userSchema });

const requirementSchema = z.enum(["discouraged", "preferred", "required"]);

const passkeyHintsSchema = z
	.array(z.enum(["hybrid", "security-key", "client-device"]))
	.optional();

const passkeyTransportsSchema = z.array(
	z.enum(["ble", "cable", "hybrid", "internal", "nfc", "smart-card", "usb"]),
);

const passkeyDescriptorsSchema = z
	.array(
		z.object({
			id: z.string(),
			type: z.literal("public-key"),
			transports: passkeyTransportsSchema.optional(),
		}),
	)
	.optional();

const passkeyCreationOptionsSchema = z.object({
	rp: z.object({ name: z.string(), id: z.string().optional() }),
	user: z.object({
		id: z.string(),
		name: z.string(),
		displayName: z.string(),
	}),
	challenge: z.string(),
	pubKeyCredParams: z.array(
		z.object({ alg: z.number(), type: z.literal("public-key") }),
	),
	timeout: z.number().optional(),
	excludeCredentials: passkeyDescriptorsSchema,
	authenticatorSelection: z
		.object({
			authenticatorAttachment: z
				.enum(["platform", "cross-platform"])
				.optional(),
			requireResidentKey: z.boolean().optional(),
			residentKey: requirementSchema.optional(),
			userVerification: requirementSchema.optional(),
		})
		.optional(),
	hints: passkeyHintsSchema,
	attestation: z
		.enum(["none", "indirect", "direct", "enterprise"])
		.optional(),
	extensions: z.object({ credProps: z.boolean().optional() }).optional(),
});

const passkeyRequestOptionsSchema = z.object({
	challenge: z.string(),
	timeout: z.number().optional(),
	rpId: z.string().optional(),
	allowCredentials: passkeyDescriptorsSchema,
	userVerification: requirementSchema.optional(),
	hints: passkeyHintsSchema,
});

const encryptedEntrySchema = z.object({
	id: z.string(),
	revision: z.number(),
	encryptionVersion: z.number(),
	keyEpoch: z.number(),
	encryptedData: z.string(),
	iv: z.string(),
	categoryId: z.string().nullable(),
	tags: z.array(z.string()),
	favorite: z.boolean(),
	passwordStrength: z.number(),
	isCompromised: z.boolean(),
	isReused: z.boolean(),
	createdAt: z.string(),
	updatedAt: z.string(),
	lastUsedAt: z.string().nullable(),
	passwordChangedAt: z.string().nullable(),
	deletedAt: z.string().nullable(),
});

const categorySchema = z.object({
	id: z.string(),
	revision: z.number(),
	encryptionVersion: z.number(),
	keyEpoch: z.number(),
	encryptedData: z.string().nullable(),
	iv: z.string().nullable(),
	name: z.string(),
	icon: z.string(),
	color: z.string(),
	order: z.number(),
	isDefault: z.boolean(),
	isLocked: z.boolean(),
	createdAt: z.string(),
	updatedAt: z.string(),
});

const noContentSchema = z.null();

export {
	passkeyCreationOptionsSchema,
	passkeyRequestOptionsSchema,
	passkeyTransportsSchema,
	categorySchema,
	encryptedEntrySchema,
	noContentSchema,
	settingsSchema,
	userResponseSchema,
	userSchema,
};
