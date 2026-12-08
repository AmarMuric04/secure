import { z } from "zod";

import { userSchema } from "../../../schemas";

const enabledMfaSchema = z.object({
	user: userSchema,
	backupCodes: z.array(z.string()),
});

export { enabledMfaSchema };
