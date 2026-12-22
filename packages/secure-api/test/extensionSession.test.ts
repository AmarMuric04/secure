import { beforeEach, describe, expect, test } from "bun:test";
import { z } from "zod";

import {
	callApi,
	createSessionCookie,
	createUser,
	readSessionCookie,
	readStatus,
	resetDatabase,
	toAuthHash,
} from "./api";

const OWNER = { email: "owner@sealed.test", password: "owner-password" };

const sessionTokenSchema = z.object({ sessionToken: z.string() });

const logInFromExtension = async () => {
	const response = await callApi({
		path: "/auth/login",
		body: { email: OWNER.email, authHash: toAuthHash(OWNER.password) },
		client: "extension",
		fetchSite: "none",
	});
	const { sessionToken } = sessionTokenSchema.parse(await response.json());

	return { response, sessionToken };
};

describe("extension sessions", () => {
	let userId = "";

	beforeEach(async () => {
		await resetDatabase();
		const user = await createUser(OWNER);

		userId = user._id.toString();
	});

	test("login returns a bearer token and sets no cookie", async () => {
		const { response, sessionToken } = await logInFromExtension();

		expect(response.status).toBe(200);
		expect(readSessionCookie(response)).toBe("");
		expect(
			await readStatus(
				callApi({
					method: "GET",
					path: "/auth/session",
					client: "extension",
					sessionToken,
				}),
			),
		).toBe(200);
	});

	test("the extension ignores the web cookie", async () => {
		const cookie = await createSessionCookie(userId);

		expect(
			await readStatus(
				callApi({
					method: "GET",
					path: "/auth/session",
					client: "extension",
					cookie,
				}),
			),
		).toBe(401);
	});

	test("the web client ignores bearer tokens", async () => {
		const { sessionToken } = await logInFromExtension();

		expect(
			await readStatus(
				callApi({ method: "GET", path: "/auth/session", sessionToken }),
			),
		).toBe(401);
	});

	test("web sessions created before the client field still work", async () => {
		const cookie = await createSessionCookie(userId);

		expect(
			await readStatus(
				callApi({ method: "GET", path: "/auth/session", cookie }),
			),
		).toBe(200);
	});

	test("cross-site web writes are still rejected", async () => {
		expect(
			await readStatus(
				callApi({
					path: "/auth/login",
					body: {
						email: OWNER.email,
						authHash: toAuthHash(OWNER.password),
					},
					fetchSite: "cross-site",
				}),
			),
		).toBe(403);
	});

	test("logout and revocation end the extension session", async () => {
		const { sessionToken } = await logInFromExtension();
		const cookie = await createSessionCookie(userId);
		const sessionsResponse = await callApi({
			method: "GET",
			path: "/auth/sessions",
			cookie,
		});
		const sessions = z
			.object({
				sessions: z.array(
					z.object({
						id: z.string(),
						client: z.string(),
						isCurrent: z.boolean(),
					}),
				),
			})
			.parse(await sessionsResponse.json());
		const extensionSession = sessions.sessions.find(
			({ client }) => client === "extension",
		);

		expect(extensionSession).toBeDefined();
		expect(
			await readStatus(
				callApi({
					method: "DELETE",
					path: `/auth/sessions/${extensionSession?.id ?? ""}`,
					cookie,
				}),
			),
		).toBe(204);
		expect(
			await readStatus(
				callApi({
					method: "GET",
					path: "/auth/session",
					client: "extension",
					sessionToken,
				}),
			),
		).toBe(401);
	});
});
