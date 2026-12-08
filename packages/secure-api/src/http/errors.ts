import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

const apiError = ({
	status,
	code,
	message,
	retryAfterSeconds,
}: {
	status: ContentfulStatusCode;
	code: string;
	message: string;
	retryAfterSeconds?: number;
}) =>
	new HTTPException(status, {
		res: Response.json(
			{ error: { code, message } },
			{
				status,
				headers: retryAfterSeconds
					? { "Retry-After": String(retryAfterSeconds) }
					: {},
			},
		),
	});

const invalidCredentials = () =>
	apiError({
		status: 401,
		code: "INVALID_CREDENTIALS",
		message: "Incorrect email or master password",
	});

const notFound = (message: string) =>
	apiError({ status: 404, code: "NOT_FOUND", message });

const DUPLICATE_KEY = 11_000;

const isDuplicateKeyError = (
	error: unknown,
): error is Error & { code: number } =>
	error instanceof Error && "code" in error && error.code === DUPLICATE_KEY;

const revisionConflict = () =>
	apiError({
		status: 409,
		code: "REVISION_CONFLICT",
		message:
			"This changed in another tab or device. The latest version is loaded; make your change again.",
	});

export {
	apiError,
	invalidCredentials,
	isDuplicateKeyError,
	notFound,
	revisionConflict,
};
