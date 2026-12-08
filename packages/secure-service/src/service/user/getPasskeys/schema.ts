import { z } from "zod";

const passkeySchema = z.object({
	id: z.string(),
	name: z.string(),
	createdAt: z.string(),
	lastUsedAt: z.string().nullable(),
});

const passkeysSchema = z.object({ passkeys: z.array(passkeySchema) });

export { passkeySchema, passkeysSchema };
