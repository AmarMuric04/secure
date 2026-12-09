import { z } from "zod";

import { categorySchema, encryptedEntrySchema } from "../../../schemas";

const vaultSchema = z.object({
	passwords: z.array(encryptedEntrySchema),
	categories: z.array(categorySchema),
	layout: z.record(z.string(), z.array(z.string())).catch({}),
});

export { vaultSchema };
