import { apiError } from "./errors";
import { factory } from "./factory";

const CLIENT_VERSION_HEADER = "x-secure-client-version";

const readClientVersion = (header: string | undefined) => {
	const version = Number(header ?? 0);

	return Number.isSafeInteger(version) && version > 0 ? version : 0;
};

const requireCurrentClient = factory.createMiddleware(
	async ($context, $next) => {
		const version = readClientVersion(
			$context.req.header(CLIENT_VERSION_HEADER),
		);

		if (version < $context.var.auth.minClientVersion) {
			throw apiError({
				status: 409,
				code: "CLIENT_OUTDATED",
				message: "Tessera was updated. Reload the page to continue.",
			});
		}

		await $next();
	},
);

export { CLIENT_VERSION_HEADER, readClientVersion, requireCurrentClient };
