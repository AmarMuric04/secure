import { z } from "zod";

const CLIENT_VERSION = 3;

const OFFLINE_ERROR_CODE = "OFFLINE";

const OFFLINE_WRITE_MESSAGE =
	"You're offline. Changes need a connection for now.";

const OFFLINE_READ_MESSAGE =
	"You're offline. Check your connection and try again.";

let apiConfig: {
	baseUrl: string;
	client: "web" | "extension";
	sessionTokenStore: {
		read: () => Promise<string | null>;
		write: (token: string | null) => Promise<void>;
	} | null;
} = { baseUrl: "", client: "web", sessionTokenStore: null };

const configureApi = (config: typeof apiConfig) => {
	apiConfig = config;
};

const writeSessionToken = async (token: string | null) => {
	await apiConfig.sessionTokenStore?.write(token);
};

const readAuthorizationHeader = async () => {
	const token = await apiConfig.sessionTokenStore?.read();

	return Object.fromEntries(
		token ? [["Authorization", `Bearer ${token}`]] : [],
	);
};

const errorBodySchema = z.object({
	error: z.object({ code: z.string(), message: z.string() }),
});

const createOfflineError = (message: string) =>
	new Error(message, { cause: { status: 0, code: OFFLINE_ERROR_CODE } });

const assertOnline = () => {
	if (!navigator.onLine) {
		throw createOfflineError(OFFLINE_WRITE_MESSAGE);
	}
};

const sendRequest = async ({
	path,
	init,
}: {
	path: string;
	init: RequestInit & { method: string };
}) => {
	try {
		return await fetch(`${apiConfig.baseUrl}${path}`, init);
	} catch (error) {
		if (error instanceof TypeError) {
			throw createOfflineError(
				init.method === "GET"
					? OFFLINE_READ_MESSAGE
					: OFFLINE_WRITE_MESSAGE,
			);
		}

		throw error;
	}
};

const requestApi = async <Schema extends z.ZodType>({
	method = "GET",
	path,
	body,
	schema,
}: {
	method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
	path: string;
	body?: unknown;
	schema: Schema;
}) => {
	if (method !== "GET") {
		assertOnline();
	}

	const response = await sendRequest({
		path,
		init: {
			method,
			credentials: apiConfig.client === "web" ? "same-origin" : "omit",
			headers: {
				"x-secure-client": apiConfig.client,
				"x-secure-client-version": String(CLIENT_VERSION),
				...(await readAuthorizationHeader()),
				...(body === undefined
					? {}
					: { "Content-Type": "application/json" }),
			},
			body: body === undefined ? undefined : JSON.stringify(body),
		},
	});
	const payload: unknown =
		response.status === 204
			? null
			: await response.json().catch(() => null);

	if (!response.ok) {
		const parsedError = errorBodySchema.safeParse(payload);

		throw new Error(
			parsedError.success
				? parsedError.data.error.message
				: `Request failed with status ${response.status}`,
			{
				cause: {
					status: response.status,
					code: parsedError.success
						? parsedError.data.error.code
						: "UNKNOWN",
				},
			},
		);
	}

	return schema.parse(payload);
};

const readErrorCause = (error: unknown) => {
	const cause = z
		.object({ status: z.number(), code: z.string() })
		.safeParse(error instanceof Error ? error.cause : undefined);

	return cause.success ? cause.data : null;
};

const isOfflineError = (error: unknown) =>
	readErrorCause(error)?.code === OFFLINE_ERROR_CODE;

export {
	assertOnline,
	configureApi,
	isOfflineError,
	readErrorCause,
	requestApi,
	writeSessionToken,
};
