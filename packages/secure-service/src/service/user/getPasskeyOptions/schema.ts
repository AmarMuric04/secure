import { z } from "zod";

import { passkeyCreationOptionsSchema } from "../../../schemas";

const passkeyOptionsSchema = z.object({
	options: passkeyCreationOptionsSchema,
});

export { passkeyOptionsSchema };
