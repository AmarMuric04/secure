import { z } from "zod";

import { requestApi, writeSessionToken } from "../../../client";
import { userResponseSchema } from "../../../schemas";

const verifyMfa = async (
	verification:
		| { method: "totp" | "backup"; code: string; mfaToken?: string }
		| { method: "passkey"; response: unknown; mfaToken?: string },
) => {
	const { sessionToken, ...signedIn } = await requestApi({
		method: "POST",
		path: "/api/auth/mfa",
		body: verification,
		schema: userResponseSchema.extend({
			sessionToken: z.string().optional(),
		}),
	});

	if (sessionToken) {
		await writeSessionToken(sessionToken);
	}

	return signedIn;
};

export { verifyMfa };
