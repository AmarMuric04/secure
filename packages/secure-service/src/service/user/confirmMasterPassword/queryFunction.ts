import { requestApi } from "../../../client";
import { noContentSchema } from "../../../schemas";

const confirmMasterPassword = (authHash: string) =>
	requestApi({
		method: "POST",
		path: "/api/user/reauth",
		body: { authHash },
		schema: noContentSchema,
	});

export { confirmMasterPassword };
