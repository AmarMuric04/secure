import { z } from "zod";

import { passkeySchema } from "../getPasskeys/schema";

const addedPasskeySchema = z.object({
	passkey: passkeySchema,
	backupCodes: z.array(z.string()),
});

export { addedPasskeySchema };
