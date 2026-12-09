import { beforeEach, describe, expect, test } from "bun:test";

import {
	AuditLogModel,
	CategoryModel,
	RateLimitBucketModel,
	UserModel,
} from "../src/db";
import { consumeRateLimit } from "../src/security/rateLimit";
import {
	callApi,
	createSessionCookie,
	createUser,
	readStatus,
	resetDatabase,
	toAuthHash,
} from "./api";

const OWNER = { email: "owner@sealed.test", password: "owner-password" };

const signIn = async () => {
	const user = await createUser(OWNER);
	const userId = user._id.toString();

	return { userId, cookie: await createSessionCookie(userId) };
};

describe("limits and logging", () => {
	beforeEach(resetDatabase);

	test("a vault stops at 200 categories", async () => {
		const { userId, cookie } = await signIn();

		await UserModel.updateOne({ _id: userId }, { minClientVersion: 2 });
		await CategoryModel.insertMany(
			Array.from({ length: 200 }, (_, index) => ({
				userId,
				name: `Category ${index}`,
				order: index,
			})),
		);

		const response = await callApi({
			path: "/vault/categories",
			cookie,
			clientVersion: 2,
			body: {
				id: "a".repeat(24),
				encryptionVersion: 2,
				encryptedData: "sealed",
				iv: "iv",
			},
		});
		const body = (await response.json()) as { error: { code: string } };

		expect(response.status).toBe(403);
		expect(body.error.code).toBe("QUOTA_EXCEEDED");
	});

	test("confirming the master password answers without changing anything", async () => {
		const { cookie } = await signIn();
		const confirm = (password: string) =>
			readStatus(
				callApi({
					path: "/user/reauth",
					cookie,
					body: { authHash: toAuthHash(password) },
				}),
			);

		expect(await confirm(OWNER.password)).toBe(204);
		expect(await confirm("wrong")).toBe(401);
	});

	test("a wrong password on a dangerous action is logged", async () => {
		const { userId, cookie } = await signIn();

		expect(
			await readStatus(
				callApi({
					method: "DELETE",
					path: "/user/profile",
					cookie,
					body: { authHash: toAuthHash("wrong") },
				}),
			),
		).toBe(401);
		expect(
			await AuditLogModel.exists({
				userId,
				action: "reauthentication_failed",
			}),
		).toBeTruthy();
	});

	test("deleting an account leaves no log rows behind", async () => {
		const { userId, cookie } = await signIn();

		expect(
			await readStatus(
				callApi({
					method: "DELETE",
					path: "/user/profile",
					cookie,
					body: { authHash: toAuthHash(OWNER.password) },
				}),
			),
		).toBe(204);
		expect(await AuditLogModel.countDocuments({ userId })).toBe(0);
	});

	test("parallel attempts on a new bucket all count", async () => {
		await RateLimitBucketModel.init();
		await Promise.all(
			Array.from({ length: 25 }, () =>
				consumeRateLimit({
					limit: "loginByIp",
					subject: "198.51.100.1",
				}),
			),
		);

		const bucket = await RateLimitBucketModel.findOne({
			key: { $regex: /^loginByIp:198\.51\.100\.1:/ },
		}).lean();

		expect(bucket?.count).toBe(25);
	});
});
