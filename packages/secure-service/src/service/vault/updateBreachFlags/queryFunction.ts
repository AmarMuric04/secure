import { z } from "zod";

import { requestApi } from "../../../client";

const updateBreachFlags = (changes: { id: string; isCompromised: boolean }[]) =>
	requestApi({
		method: "PATCH",
		path: "/api/vault/passwords/breach",
		body: { changes },
		schema: z.null(),
	});

export { updateBreachFlags };
