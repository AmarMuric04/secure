import { z } from "zod";

const emailSchema = z
	.email()
	.max(254)
	.transform((email) => email.trim().toLowerCase());

const authHashSchema = z.string().regex(/^[a-f\d]{64}$/);

const saltSchema = z.string().regex(/^[a-f\d]{32,64}$/);

const encryptedVaultKeySchema = z
	.string()
	.max(256)
	.regex(/^v2\.[\w+/=-]+\.[\w+/=-]+$/);

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i);

const recordIdSchema = z.string().regex(/^[a-f\d]{24}$/);

const totpCodeSchema = z.string().regex(/^\d{6}$/);

const base64UrlSchema = z
	.string()
	.min(1)
	.max(4_096)
	.regex(/^[\w-]+$/);

const credentialBaseSchema = {
	id: base64UrlSchema,
	rawId: base64UrlSchema,
	authenticatorAttachment: z.enum(["platform", "cross-platform"]).optional(),
	clientExtensionResults: z.object({}),
	type: z.literal("public-key"),
};

const passkeyRegistrationSchema = z.object({
	...credentialBaseSchema,
	response: z.object({
		clientDataJSON: base64UrlSchema,
		attestationObject: base64UrlSchema,
		transports: z.array(z.string().max(32)).max(10).optional(),
	}),
});

const passkeyAssertionSchema = z.object({
	...credentialBaseSchema,
	response: z.object({
		clientDataJSON: base64UrlSchema,
		authenticatorData: base64UrlSchema,
		signature: base64UrlSchema,
		userHandle: base64UrlSchema.optional(),
	}),
});

const passwordMetadataSchema = z.object({
	categoryId: objectIdSchema.nullable(),
	tags: z.array(z.string().trim().min(1).max(50)).max(20),
	favorite: z.boolean(),
	passwordStrength: z.int().min(0).max(4),
	isCompromised: z.boolean(),
	isReused: z.boolean(),
});

const payloadSchema = {
	encryptedData: z.string().min(1).max(100_000),
	iv: z.string().min(1).max(64),
};

const passwordEntryBodySchema = z.object({
	...payloadSchema,
	encryptionVersion: z.literal(1).optional(),
	metadata: passwordMetadataSchema,
});

const revisionSchema = z.int().min(0);

const keyEpochSchema = z.int().min(0);

const previousKeysSchema = z
	.array(
		z.object({
			epoch: keyEpochSchema,
			encryptedKey: z
				.string()
				.max(256)
				.regex(/^v1\.[\w+/=-]+\.[\w+/=-]+$/),
		}),
	)
	.min(1)
	.max(100);

const sealedFormatSchema = { encryptionVersion: z.literal(2) };

const sealedEntryBodySchema = z.object({
	...payloadSchema,
	...sealedFormatSchema,
	keyEpoch: keyEpochSchema.optional(),
	categoryId: objectIdSchema.nullable(),
});

const passwordEntryCreateBodySchema = z.union([
	passwordEntryBodySchema.extend({ id: objectIdSchema.optional() }),
	sealedEntryBodySchema.extend({ id: recordIdSchema }),
]);

const passwordEntryUpdateBodySchema = z.union([
	passwordEntryBodySchema.extend({
		isPasswordChanged: z.boolean(),
		expectedRevision: revisionSchema.optional(),
	}),
	sealedEntryBodySchema.extend({ expectedRevision: revisionSchema }),
]);

const BULK_ENTRY_LIMIT = 200;

const sealedPayloadChangeSchema = z.object({
	...payloadSchema,
	id: objectIdSchema,
	expectedRevision: revisionSchema,
	keyEpoch: keyEpochSchema.optional(),
});

const payloadChangesBodySchema = z.object({
	changes: z.array(sealedPayloadChangeSchema).min(1).max(BULK_ENTRY_LIMIT),
});

const migrationBodySchema = z
	.object({
		entries: z.array(sealedPayloadChangeSchema).max(BULK_ENTRY_LIMIT),
		categories: z.array(sealedPayloadChangeSchema).max(BULK_ENTRY_LIMIT),
	})
	.refine(
		({ entries, categories }) => entries.length + categories.length > 0,
	);

const breachFlagsBodySchema = z.object({
	changes: z
		.array(z.object({ id: objectIdSchema, isCompromised: z.boolean() }))
		.min(1)
		.max(BULK_ENTRY_LIMIT),
});

const bulkPasswordEntriesBodySchema = z.object({
	entries: z
		.array(passwordEntryCreateBodySchema)
		.min(1)
		.max(BULK_ENTRY_LIMIT),
});

const settingsSchema = z
	.object({
		theme: z.enum(["light", "dark", "system"]),
		autoLockMinutes: z.union([
			z.literal(1),
			z.literal(5),
			z.literal(15),
			z.literal(30),
			z.literal(60),
		]),
		clearClipboardSeconds: z.union([
			z.literal(30),
			z.literal(60),
			z.literal(90),
			z.literal(120),
		]),
		showPasswordStrength: z.boolean(),
		emailOnNewLogin: z.boolean(),
		emailOnPasswordChange: z.boolean(),
		emailSecurityAlerts: z.boolean(),
		defaultView: z.enum(["grid", "list"]),
		defaultSort: z.enum(["name", "updated", "created"]),
		showFavicons: z.boolean(),
		passwordMaxAgeDays: z.union([
			z.literal(0),
			z.literal(30),
			z.literal(60),
			z.literal(90),
			z.literal(180),
			z.literal(365),
		]),
	})
	.partial();

export {
	authHashSchema,
	emailSchema,
	encryptedVaultKeySchema,
	keyEpochSchema,
	objectIdSchema,
	breachFlagsBodySchema,
	passkeyAssertionSchema,
	passkeyRegistrationSchema,
	bulkPasswordEntriesBodySchema,
	passwordEntryCreateBodySchema,
	passwordEntryUpdateBodySchema,
	payloadChangesBodySchema,
	migrationBodySchema,
	payloadSchema,
	previousKeysSchema,
	recordIdSchema,
	revisionSchema,
	sealedFormatSchema,
	saltSchema,
	settingsSchema,
	totpCodeSchema,
};
