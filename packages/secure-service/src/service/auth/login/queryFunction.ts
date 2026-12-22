import { requestApi, writeSessionToken } from "../../../client";
import { loginSchema } from "./schema";

const login = async (credentials: { email: string; authHash: string }) => {
	const result = await requestApi({
		method: "POST",
		path: "/api/auth/login",
		body: credentials,
		schema: loginSchema,
	});

	if (result.status === "mfa") {
		return result;
	}

	const { sessionToken, ...signedIn } = result;

	if (sessionToken) {
		await writeSessionToken(sessionToken);
	}

	return signedIn;
};

export { login };
