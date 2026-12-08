import { requestApi } from "../../../client";
import { passkeyOptionsSchema } from "./schema";

const getPasskeyOptions = (authHash: string) =>
	requestApi({
		method: "POST",
		path: "/api/user/passkeys/options",
		body: { authHash },
		schema: passkeyOptionsSchema,
	});

export { getPasskeyOptions };
