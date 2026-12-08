import { z } from "zod";

import { requestApi } from "../../../client";

const retirePreviousKeys = (keyEpoch: number) =>
	requestApi({
		method: "POST",
		path: "/api/vault/keys/retire",
		body: { keyEpoch },
		schema: z.null(),
	});

export { retirePreviousKeys };
