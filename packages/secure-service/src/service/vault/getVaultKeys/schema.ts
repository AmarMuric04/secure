import { z } from "zod";

const vaultKeysSchema = z.object({
	salt: z.string().nullable(),
	encryptedVaultKey: z.string().nullable(),
	keyVersion: z.union([z.literal(1), z.literal(2)]),
	keyEpoch: z.number(),
	previousKeys: z.array(
		z.object({ epoch: z.number(), encryptedKey: z.string() }),
	),
});

export { vaultKeysSchema };
