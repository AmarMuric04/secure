import { z } from "zod";

const createdEntriesSchema = z.object({
	createdCount: z.number(),
	skippedCount: z.number(),
});

export { createdEntriesSchema };
