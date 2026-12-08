import { beforeEach, describe, expect, test } from "bun:test";
import { Types } from "mongoose";

import { CategoryModel, PasswordEntryModel, UserModel } from "../src/db";
import {
	callApi,
	createSessionCookie,
	createUser,
	readStatus,
	resetDatabase,
} from "./api";

const METADATA = {
	categoryId: null,
	tags: [],
	favorite: false,
	passwordStrength: 0,
	isCompromised: false,
	isReused: false,
};

const SEALED_ENTRY = {
	encryptedData: "ciphertext",
	iv: "iv",
	metadata: METADATA,
};

const createSignedInUser = async (email: string) => {
	const user = await createUser({ email, password: "owner-password" });

	return {
		userId: user._id.toString(),
		cookie: await createSessionCookie(user._id.toString()),
	};
};

const createEntry = async ({ cookie, id }: { cookie: string; id?: string }) => {
	const response = await callApi({
		path: "/vault/passwords",
		cookie,
		body: { ...SEALED_ENTRY, ...(id ? { id } : {}) },
	});
	const { password } = (await response.json()) as {
		password: { id: string; revision: number };
	};

	return password;
};

const readStoredEntry = (id: string) => PasswordEntryModel.findById(id).lean();

const readErrorCode = async (response: Response) => {
	const body = (await response.json()) as { error: { code: string } };

	return body.error.code;
};

describe("the client version gate", () => {
	beforeEach(resetDatabase);

	test("blocks every vault route for an older client", async () => {
		const { userId, cookie } = await createSignedInUser("a@sealed.test");
		const entry = await createEntry({ cookie });

		await UserModel.updateOne({ _id: userId }, { minClientVersion: 2 });

		const requests = [
			callApi({
				method: "GET",
				path: "/vault",
				cookie,
				clientVersion: 1,
			}),
			callApi({ method: "GET", path: "/vault/keys", cookie }),
			callApi({ path: "/vault/passwords", cookie, body: SEALED_ENTRY }),
			callApi({
				method: "PATCH",
				path: `/vault/passwords/${entry.id}/used`,
				cookie,
			}),
			callApi({
				path: "/vault/categories",
				cookie,
				body: { name: "Travel" },
			}),
		];

		for (const response of await Promise.all(requests)) {
			expect(response.status).toBe(409);
			expect(await readErrorCode(response)).toBe("CLIENT_OUTDATED");
		}

		expect(
			await readStatus(
				callApi({
					method: "GET",
					path: "/vault",
					cookie,
					clientVersion: 2,
				}),
			),
		).toBe(200);
	});
});

describe("revisions", () => {
	beforeEach(resetDatabase);

	test("every write through the current routes marks the entry v1 and bumps its revision", async () => {
		const { cookie } = await createSignedInUser("b@sealed.test");
		const entry = await createEntry({ cookie });
		const writes = [
			() =>
				callApi({
					method: "PUT",
					path: `/vault/passwords/${entry.id}`,
					cookie,
					body: { ...SEALED_ENTRY, isPasswordChanged: false },
				}),
			() =>
				callApi({
					method: "PATCH",
					path: `/vault/passwords/${entry.id}/used`,
					cookie,
				}),
			() =>
				callApi({
					method: "PATCH",
					path: "/vault/passwords/breach",
					cookie,
					body: { changes: [{ id: entry.id, isCompromised: true }] },
				}),
			() =>
				callApi({
					method: "DELETE",
					path: `/vault/passwords/${entry.id}`,
					cookie,
				}),
			() =>
				callApi({
					path: `/vault/passwords/${entry.id}/restore`,
					cookie,
				}),
		];

		expect(entry.revision).toBe(0);

		for (const write of writes) {
			const response = await write();

			expect(response.ok).toBe(true);
		}

		const stored = await readStoredEntry(entry.id);

		expect(stored?.revision).toBe(writes.length);
		expect(stored?.encryptionVersion).toBe(1);
	});

	test("an edit from a stale revision is refused", async () => {
		const { cookie } = await createSignedInUser("c@sealed.test");
		const entry = await createEntry({ cookie });
		const update = (expectedRevision: number) =>
			callApi({
				method: "PUT",
				path: `/vault/passwords/${entry.id}`,
				cookie,
				body: {
					...SEALED_ENTRY,
					isPasswordChanged: false,
					expectedRevision,
				},
			});

		expect(await readStatus(update(0))).toBe(200);

		const stale = await update(0);

		expect(stale.status).toBe(409);
		expect(await readErrorCode(stale)).toBe("REVISION_CONFLICT");
		expect(await readStatus(update(1))).toBe(200);
	});

	test("a category edit from a stale revision is refused", async () => {
		const { cookie } = await createSignedInUser("d@sealed.test");
		const created = await callApi({
			path: "/vault/categories",
			cookie,
			body: { name: "Travel" },
		});
		const { category } = (await created.json()) as {
			category: { id: string };
		};
		const rename = (expectedRevision: number) =>
			callApi({
				method: "PUT",
				path: `/vault/categories/${category.id}`,
				cookie,
				body: { name: "Trips", expectedRevision },
			});

		expect(await readStatus(rename(0))).toBe(200);
		expect(await readStatus(rename(0))).toBe(409);
	});
});

describe("records stored before revisions existed", () => {
	beforeEach(resetDatabase);

	test("can be edited from revision 0", async () => {
		const { userId, cookie } = await createSignedInUser("e@sealed.test");
		const entry = await createEntry({ cookie });
		const category = await CategoryModel.create({ userId, name: "Old" });

		await PasswordEntryModel.collection.updateOne(
			{ _id: new Types.ObjectId(entry.id) },
			{ $unset: { revision: "" } },
		);
		await CategoryModel.collection.updateOne(
			{ _id: category._id },
			{ $unset: { revision: "" } },
		);

		expect(
			await readStatus(
				callApi({
					method: "PUT",
					path: `/vault/passwords/${entry.id}`,
					cookie,
					body: {
						...SEALED_ENTRY,
						isPasswordChanged: false,
						expectedRevision: 0,
					},
				}),
			),
		).toBe(200);
		expect(
			await readStatus(
				callApi({
					method: "PUT",
					path: `/vault/categories/${category._id.toString()}`,
					cookie,
					body: { name: "Renamed", expectedRevision: 0 },
				}),
			),
		).toBe(200);

		const stored = await readStoredEntry(entry.id);

		expect(stored?.revision).toBe(1);
	});
});

describe("ids chosen by the client", () => {
	beforeEach(resetDatabase);

	test("are used as given and never overwrite an existing entry", async () => {
		const { cookie } = await createSignedInUser("e@sealed.test");
		const id = new Types.ObjectId().toString();
		const entry = await createEntry({ cookie, id });
		const repeat = await callApi({
			path: "/vault/passwords",
			cookie,
			body: { ...SEALED_ENTRY, id },
		});

		expect(entry.id).toBe(id);
		expect(repeat.status).toBe(409);
		expect(await readErrorCode(repeat)).toBe("ID_TAKEN");
	});

	test("an import keeps going past an id that already exists", async () => {
		const { cookie } = await createSignedInUser("f@sealed.test");
		const takenId = new Types.ObjectId().toString();

		await createEntry({ cookie, id: takenId });

		const response = await callApi({
			path: "/vault/passwords/bulk",
			cookie,
			body: {
				entries: [
					{ ...SEALED_ENTRY, id: new Types.ObjectId().toString() },
					{ ...SEALED_ENTRY, id: takenId },
					{ ...SEALED_ENTRY },
				],
			},
		});
		const body = (await response.json()) as {
			createdCount: number;
			skippedCount: number;
		};

		expect(response.status).toBe(201);
		expect(body).toEqual({ createdCount: 2, skippedCount: 1 });
	});
});
