import { z } from "zod";

import { requestApi } from "../../../client";

const claimVaultFormat = () =>
	requestApi({
		method: "POST",
		path: "/api/vault/format/claim",
		schema: z.null(),
	});

export { claimVaultFormat };
