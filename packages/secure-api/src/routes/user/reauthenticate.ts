import type { Context } from "hono";

import { UserModel } from "../../db";
import { recordFailedReauthentication } from "../../http/audit";
import { apiError } from "../../http/errors";
import { enforceRateLimit } from "../../http/request";
import { verifySecret } from "../../security/secrets";

const reauthenticate = async ({
	context,
	userId,
	authHash,
}: {
	context: Context;
	userId: string;
	authHash: string;
}) => {
	await enforceRateLimit({ limit: "reauthenticateByUser", subject: userId });

	const user = await UserModel.findById(userId);

	if (user && !user.authHash) {
		throw apiError({
			status: 403,
			code: "MASTER_PASSWORD_REQUIRED",
			message: "Set a master password before doing this",
		});
	}

	if (
		!user ||
		!(await verifySecret({ secret: authHash, secretHash: user.authHash }))
	) {
		await recordFailedReauthentication({ context, userId });
		throw apiError({
			status: 401,
			code: "INVALID_CREDENTIALS",
			message: "Incorrect master password",
		});
	}

	return user;
};

export { reauthenticate };
