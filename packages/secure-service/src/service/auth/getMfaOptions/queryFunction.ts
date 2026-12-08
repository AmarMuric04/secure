import { requestApi } from "../../../client";
import { mfaOptionsSchema } from "./schema";

const getMfaOptions = (challenge: { mfaToken?: string }) =>
	requestApi({
		method: "POST",
		path: "/api/auth/mfa/options",
		body: challenge,
		schema: mfaOptionsSchema,
	});

export { getMfaOptions };
