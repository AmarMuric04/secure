import { z } from "zod";

const movedEntriesSchema = z.object({
	updatedCount: z.number(),
	skippedCount: z.number(),
	entries: z.array(
		z.object({
			id: z.string(),
			revision: z.number(),
			updatedAt: z.string(),
		}),
	),
});

export { movedEntriesSchema };
