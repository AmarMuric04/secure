import { beforeEach, describe, expect, test } from "bun:test";
import { Types } from "mongoose";

import { PasswordEntryModel, UserModel } from "../src/db";
import {
	callApi,
	createSessionCookie,
	createUser,
	readStatus,
	resetDatabase,
	toAuthHash,
} from "./api";

const ROTATING_CLIENT = 3;

const SALT = "b".repeat(32);

const readErrorCode = async (response: Response) => {
	const body = (await response.json()) as { error: { code: string } };

	return body.error.code;
};

const createSealedAccount = async (email: string) => {
	const user = await createUser({ email, password: "owner-password" });
	const userId = user._id.toString();
	const cookie = await createSessionCookie(userId);

	await UserModel.updateOne({ _id: userId }, { minClientVersion: 2 });

	return { userId, cookie };
};

const createSealedEntry = async ({
	cookie,
	keyEpoch,
}: {
	cookie: string;
	keyEpoch?: number;
}) => {
	const response = await callApi({
		path: "/vault/passwords",
		cookie,
		clientVersion: ROTATING_CLIENT,
		body: {
			id: new Types.ObjectId().toString(),
			encryptionVersion: 2,
			encryptedData: "sealed",
			iv: "iv",
			categoryId: null,
			...(keyEpoch === undefined ? {} : { keyEpoch }),
		},
	});

	return response;
};

const changePassword = ({
	cookie,
	keyEpoch,
	previousEpochs,
	currentPassword = "owner-password",
	nextPassword,
	clientVersion = ROTATING_CLIENT,
}: {
	cookie: string;
	keyEpoch: number;
	previousEpochs: number[];
	currentPassword?: string;
	nextPassword: string;
	clientVersion?: number;
}) =>
	callApi({
		method: "PATCH",
		path: "/vault/keys",
		cookie,
		clientVersion,
		body: {
			currentAuthHash: toAuthHash(currentPassword),
			salt: SALT,
			authHash: toAuthHash(nextPassword),
			encryptedVaultKey: "v2.cccc.dddd",
			keyEpoch,
			previousKeys: previousEpochs.map((epoch) => ({
				epoch,
				encryptedKey: `v1.iv${epoch}.key${epoch}`,
			})),
		},
	});

const reseal = ({
	cookie,
	id,
	expectedRevision,
	keyEpoch,
}: {
	cookie: string;
	id: string;
	expectedRevision: number;
	keyEpoch: number;
}) =>
	callApi({
		path: "/vault/format/migrate",
		cookie,
		clientVersion: ROTATING_CLIENT,
		body: {
			entries: [
				{
					id,
					expectedRevision,
					encryptedData: "resealed",
					iv: "iv",
					keyEpoch,
				},
			],
			categories: [],
		},
	});

const retire = ({ cookie, keyEpoch }: { cookie: string; keyEpoch: number }) =>
	callApi({
		path: "/vault/keys/retire",
		cookie,
		clientVersion: ROTATING_CLIENT,
		body: { keyEpoch },
	});

describe("changing the master password", () => {
	beforeEach(resetDatabase);

	test("stores a new key, keeps the old one and blocks older clients", async () => {
		const { userId, cookie } = await createSealedAccount("a@rotate.test");
		const response = await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [0],
			nextPassword: "next-password",
		});

		expect(response.status).toBe(200);

		const user = await UserModel.findById(userId).lean();

		expect(user?.keyEpoch).toBe(1);
		expect(user?.minClientVersion).toBe(ROTATING_CLIENT);
		expect(
			user?.previousKeys.map(({ epoch, encryptedKey }) => ({
				epoch,
				encryptedKey,
			})),
		).toEqual([{ epoch: 0, encryptedKey: "v1.iv0.key0" }]);

		const keysResponse = await callApi({
			method: "GET",
			path: "/vault/keys",
			cookie,
			clientVersion: ROTATING_CLIENT,
		});
		const keys = (await keysResponse.json()) as {
			keyEpoch: number;
			previousKeys: { epoch: number }[];
		};

		expect(keys.keyEpoch).toBe(1);
		expect(keys.previousKeys).toHaveLength(1);

		const outdated = await callApi({
			method: "GET",
			path: "/vault/keys",
			cookie,
			clientVersion: 2,
		});

		expect(outdated.status).toBe(409);
	});

	test("an older client can't change the password", async () => {
		const { cookie } = await createSealedAccount("b@rotate.test");
		const response = await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [0],
			nextPassword: "next-password",
			clientVersion: 2,
		});

		expect(response.status).toBe(409);
		expect(await readErrorCode(response)).toBe("CLIENT_OUTDATED");
	});

	test("refuses a change that skips an epoch or drops a key still in use", async () => {
		const { cookie } = await createSealedAccount("c@rotate.test");
		const skipped = await changePassword({
			cookie,
			keyEpoch: 2,
			previousEpochs: [0],
			nextPassword: "next-password",
		});
		const dropped = await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [5],
			nextPassword: "next-password",
		});

		expect(skipped.status).toBe(409);
		expect(dropped.status).toBe(409);

		await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [0],
			nextPassword: "next-password",
		});

		const forgetsFirst = await changePassword({
			cookie,
			keyEpoch: 2,
			previousEpochs: [1],
			currentPassword: "next-password",
			nextPassword: "third-password",
		});
		const keepsBoth = await changePassword({
			cookie,
			keyEpoch: 2,
			previousEpochs: [1, 0],
			currentPassword: "next-password",
			nextPassword: "third-password",
		});

		expect(forgetsFirst.status).toBe(409);
		expect(keepsBoth.status).toBe(200);
	});

	test("a wrong current password changes nothing", async () => {
		const { userId, cookie } = await createSealedAccount("d@rotate.test");
		const response = await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [0],
			currentPassword: "wrong-password",
			nextPassword: "next-password",
		});

		expect(response.status).toBe(401);
		const user = await UserModel.findById(userId).lean();

		expect(user?.keyEpoch).toBe(0);
	});
});

describe("re-sealing under the new key", () => {
	beforeEach(resetDatabase);

	test("accepts writes under the old key until it is retired", async () => {
		const { cookie } = await createSealedAccount("e@rotate.test");

		await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [0],
			nextPassword: "next-password",
		});

		const lateWrite = await createSealedEntry({ cookie, keyEpoch: 0 });

		expect(lateWrite.status).toBe(201);

		const { password: late } = (await lateWrite.json()) as {
			password: { id: string; revision: number; keyEpoch: number };
		};

		expect(late.keyEpoch).toBe(0);

		const blocked = await retire({ cookie, keyEpoch: 1 });

		expect(blocked.status).toBe(409);
		expect(await readErrorCode(blocked)).toBe("RESEAL_PENDING");

		const resealed = await reseal({
			cookie,
			id: late.id,
			expectedRevision: late.revision,
			keyEpoch: 1,
		});

		expect(await resealed.json()).toEqual({
			migratedCount: 1,
			skippedCount: 0,
		});
		const stored = await PasswordEntryModel.findById(late.id).lean();

		expect(stored?.keyEpoch).toBe(1);
		expect(await readStatus(retire({ cookie, keyEpoch: 1 }))).toBe(204);

		const afterRetire = await createSealedEntry({ cookie, keyEpoch: 0 });

		expect(afterRetire.status).toBe(409);
		expect(await readErrorCode(afterRetire)).toBe("KEY_CHANGED");
		expect(
			await readStatus(createSealedEntry({ cookie, keyEpoch: 1 })),
		).toBe(201);
	});

	test("re-sealing must use the current key and skips records already on it", async () => {
		const { cookie } = await createSealedAccount("f@rotate.test");
		const createdResponse = await createSealedEntry({ cookie });
		const { password: entry } = (await createdResponse.json()) as {
			password: { id: string; revision: number };
		};

		await changePassword({
			cookie,
			keyEpoch: 1,
			previousEpochs: [0],
			nextPassword: "next-password",
		});

		const underOldKey = await reseal({
			cookie,
			id: entry.id,
			expectedRevision: entry.revision,
			keyEpoch: 0,
		});

		expect(underOldKey.status).toBe(409);
		expect(await readErrorCode(underOldKey)).toBe("KEY_CHANGED");

		const first = await reseal({
			cookie,
			id: entry.id,
			expectedRevision: entry.revision,
			keyEpoch: 1,
		});
		const again = await reseal({
			cookie,
			id: entry.id,
			expectedRevision: entry.revision + 1,
			keyEpoch: 1,
		});

		expect(await first.json()).toEqual({
			migratedCount: 1,
			skippedCount: 0,
		});
		expect(await again.json()).toEqual({
			migratedCount: 0,
			skippedCount: 1,
		});
	});
});
