import { requestApi, writeSessionToken } from "../../../client";
import { noContentSchema } from "../../../schemas";

const logout = async () => {
	try {
		return await requestApi({
			method: "POST",
			path: "/api/auth/logout",
			schema: noContentSchema,
		});
	} finally {
		await writeSessionToken(null);
	}
};

export { logout };
