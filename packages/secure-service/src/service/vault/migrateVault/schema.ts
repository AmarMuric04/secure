import { z } from "zod";

const migratedVaultSchema = z.object({
	migratedCount: z.number(),
	skippedCount: z.number(),
});

export { migratedVaultSchema };
