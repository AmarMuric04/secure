import { z } from "zod";

import { passkeyRequestOptionsSchema } from "../../../schemas";

const mfaOptionsSchema = z.object({
	methods: z.array(z.enum(["passkey", "totp", "backup"])),
	passkeyOptions: passkeyRequestOptionsSchema.nullable(),
});

export { mfaOptionsSchema };
