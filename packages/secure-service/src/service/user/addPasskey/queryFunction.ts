import { requestApi } from "../../../client";
import { addedPasskeySchema } from "./schema";

const addPasskey = (passkey: { name: string; response: unknown }) =>
	requestApi({
		method: "POST",
		path: "/api/user/passkeys",
		body: passkey,
		schema: addedPasskeySchema,
	});

export { addPasskey };
