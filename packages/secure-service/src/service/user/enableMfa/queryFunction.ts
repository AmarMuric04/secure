import { requestApi } from "../../../client";
import { enabledMfaSchema } from "./schema";

const enableMfa = (confirmation: {
	secret: string;
	code: string;
	authHash: string;
}) =>
	requestApi({
		method: "POST",
		path: "/api/user/mfa",
		body: confirmation,
		schema: enabledMfaSchema,
	});

export { enableMfa };
