import { z } from "zod";

const updatedPayloadsSchema = z.object({
	updatedCount: z.number(),
	skippedCount: z.number(),
});

export { updatedPayloadsSchema };
