import { z } from "zod";

import { passkeyTransportsSchema } from "../../../schemas";

const passkeySchema = z.object({
	id: z.string(),
	credentialId: z.string(),
	transports: passkeyTransportsSchema.catch([]),
	name: z.string(),
	createdAt: z.string(),
	lastUsedAt: z.string().nullable(),
});

const passkeysSchema = z.object({ passkeys: z.array(passkeySchema) });

export { passkeySchema, passkeysSchema };
