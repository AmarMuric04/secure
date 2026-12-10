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

const CURRENT_CLIENT = 2;

const toSealedEntry = (id = new Types.ObjectId().toString()) => ({
	id,
	encryptionVersion: 2,
	encryptedData: "sealed",
	iv: "iv",
	categoryId: null,
});

const createSignedInUser = async (email: string) => {
	const user = await createUser({ email, password: "owner-password" });

	return {
		userId: user._id.toString(),
		cookie: await createSessionCookie(user._id.toString()),
	};
};

const createLegacyEntry = async (userId: string) => {
	const entry = await PasswordEntryModel.create({
		userId,
		encryptedData: "ciphertext",
		iv: "iv",
		encryptionVersion: 1,
		tags: [],
		favorite: false,
		passwordStrength: 0,
		isCompromised: false,
		isReused: false,
		passwordChangedAt: new Date(),
	});

	return { id: entry._id.toString(), revision: entry.revision };
};

const readStoredEntry = (id: string) => PasswordEntryModel.findById(id).lean();

const readErrorCode = async (response: Response) => {
	const body = (await response.json()) as { error: { code: string } };

	return body.error.code;
};

const claimFormat = (cookie: string) =>
	callApi({
		path: "/vault/format/claim",
		cookie,
		clientVersion: CURRENT_CLIENT,
	});

const createSealedEntry = async ({
	cookie,
	id,
}: {
	cookie: string;
	id?: string;
}) => {
	const response = await callApi({
		path: "/vault/passwords",
		cookie,
		clientVersion: CURRENT_CLIENT,
		body: toSealedEntry(id),
	});
	const { password } = (await response.json()) as {
		password: { id: string; revision: number };
	};

	return password;
};

const updateSealedEntry = ({
	cookie,
	id,
	expectedRevision,
}: {
	cookie: string;
	id: string;
	expectedRevision: number;
}) =>
	callApi({
		method: "PUT",
		path: `/vault/passwords/${id}`,
		cookie,
		clientVersion: CURRENT_CLIENT,
		body: {
			encryptionVersion: 2,
			encryptedData: "edited",
			iv: "iv",
			categoryId: null,
			expectedRevision,
		},
	});

const createSealedCategory = async (cookie: string) => {
	const id = new Types.ObjectId().toString();

	await callApi({
		path: "/vault/categories",
		cookie,
		clientVersion: CURRENT_CLIENT,
		body: { id, encryptionVersion: 2, encryptedData: "sealed", iv: "iv" },
	});

	return id;
};

const renameSealedCategory = ({
	cookie,
	id,
	expectedRevision,
}: {
	cookie: string;
	id: string;
	expectedRevision: number;
}) =>
	callApi({
		method: "PUT",
		path: `/vault/categories/${id}`,
		cookie,
		clientVersion: CURRENT_CLIENT,
		body: {
			encryptionVersion: 2,
			payload: { encryptedData: "renamed", iv: "iv" },
			expectedRevision,
		},
	});

describe("the client version gate", () => {
	beforeEach(resetDatabase);

	test("blocks every vault route for an older client", async () => {
		const { userId, cookie } = await createSignedInUser("a@sealed.test");
		const entry = await createLegacyEntry(userId);

		await UserModel.updateOne({ _id: userId }, { minClientVersion: 2 });

		const requests = [
			callApi({
				method: "GET",
				path: "/vault",
				cookie,
				clientVersion: 1,
			}),
			callApi({ method: "GET", path: "/vault/keys", cookie }),
			callApi({
				path: "/vault/passwords",
				cookie,
				body: toSealedEntry(),
			}),
			callApi({
				method: "PUT",
				path: `/vault/passwords/${entry.id}`,
				cookie,
				body: { ...toSealedEntry(), expectedRevision: 0 },
			}),
			callApi({
				path: "/vault/categories",
				cookie,
				body: {
					id: new Types.ObjectId().toString(),
					encryptionVersion: 2,
					encryptedData: "sealed",
					iv: "iv",
				},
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

	test("every write bumps the entry's revision", async () => {
		const { cookie } = await createSignedInUser("b@sealed.test");

		await claimFormat(cookie);

		const entry = await createSealedEntry({ cookie });
		const writes = [
			() =>
				updateSealedEntry({
					cookie,
					id: entry.id,
					expectedRevision: 0,
				}),
			() =>
				callApi({
					method: "PATCH",
					path: "/vault/passwords/payload",
					cookie,
					clientVersion: CURRENT_CLIENT,
					body: {
						changes: [
							{
								id: entry.id,
								expectedRevision: 1,
								encryptedData: "used",
								iv: "iv",
							},
						],
					},
				}),
			() =>
				callApi({
					method: "DELETE",
					path: `/vault/passwords/${entry.id}`,
					cookie,
					clientVersion: CURRENT_CLIENT,
				}),
			() =>
				callApi({
					path: `/vault/passwords/${entry.id}/restore`,
					cookie,
					clientVersion: CURRENT_CLIENT,
				}),
		];

		expect(entry.revision).toBe(0);

		for (const write of writes) {
			const response = await write();

			expect(response.ok).toBe(true);
		}

		const stored = await readStoredEntry(entry.id);

		expect(stored?.revision).toBe(writes.length);
		expect(stored?.encryptionVersion).toBe(2);
	});

	test("an edit from a stale revision is refused", async () => {
		const { cookie } = await createSignedInUser("c@sealed.test");

		await claimFormat(cookie);

		const entry = await createSealedEntry({ cookie });
		const update = (expectedRevision: number) =>
			updateSealedEntry({ cookie, id: entry.id, expectedRevision });

		expect(await readStatus(update(0))).toBe(200);

		const stale = await update(0);

		expect(stale.status).toBe(409);
		expect(await readErrorCode(stale)).toBe("REVISION_CONFLICT");
		expect(await readStatus(update(1))).toBe(200);
	});

	test("a category edit from a stale revision is refused", async () => {
		const { cookie } = await createSignedInUser("d@sealed.test");

		await claimFormat(cookie);

		const id = await createSealedCategory(cookie);
		const rename = (expectedRevision: number) =>
			renameSealedCategory({ cookie, id, expectedRevision });

		expect(await readStatus(rename(0))).toBe(200);
		expect(await readStatus(rename(0))).toBe(409);
	});

	test("a move to trash from a stale revision is refused", async () => {
		const { cookie } = await createSignedInUser("e@sealed.test");

		await claimFormat(cookie);

		const entry = await createSealedEntry({ cookie });
		const trash = (expectedRevision: number) =>
			callApi({
				method: "DELETE",
				path: `/vault/passwords/${entry.id}?expectedRevision=${expectedRevision}`,
				cookie,
				clientVersion: CURRENT_CLIENT,
			});

		await updateSealedEntry({ cookie, id: entry.id, expectedRevision: 0 });

		const stale = await trash(0);
		const untouched = await readStoredEntry(entry.id);

		expect(stale.status).toBe(409);
		expect(await readErrorCode(stale)).toBe("REVISION_CONFLICT");
		expect(untouched?.deletedAt).toBeFalsy();
		expect(await readStatus(trash(1))).toBe(204);
		expect(await readStatus(trash(2))).toBe(404);
	});
});

describe("records stored before revisions existed", () => {
	beforeEach(resetDatabase);

	test("can be edited from revision 0", async () => {
		const { userId, cookie } = await createSignedInUser("e@sealed.test");
		const entry = await createLegacyEntry(userId);
		const category = await CategoryModel.create({ userId, name: "Old" });

		await PasswordEntryModel.collection.updateOne(
			{ _id: new Types.ObjectId(entry.id) },
			{ $unset: { revision: "" } },
		);
		await CategoryModel.collection.updateOne(
			{ _id: category._id },
			{ $unset: { revision: "" } },
		);
		await claimFormat(cookie);

		expect(
			await readStatus(
				updateSealedEntry({
					cookie,
					id: entry.id,
					expectedRevision: 0,
				}),
			),
		).toBe(200);
		expect(
			await readStatus(
				renameSealedCategory({
					cookie,
					id: category._id.toString(),
					expectedRevision: 0,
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

		await claimFormat(cookie);

		const id = new Types.ObjectId().toString();
		const entry = await createSealedEntry({ cookie, id });
		const repeat = await callApi({
			path: "/vault/passwords",
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: toSealedEntry(id),
		});

		expect(entry.id).toBe(id);
		expect(repeat.status).toBe(409);
		expect(await readErrorCode(repeat)).toBe("ID_TAKEN");
	});

	test("an import keeps going past an id that already exists", async () => {
		const { cookie } = await createSignedInUser("f@sealed.test");

		await claimFormat(cookie);

		const takenId = new Types.ObjectId().toString();

		await createSealedEntry({ cookie, id: takenId });

		const response = await callApi({
			path: "/vault/passwords/bulk",
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: {
				entries: [
					toSealedEntry(),
					toSealedEntry(takenId),
					toSealedEntry(),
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

describe("claiming the new format", () => {
	beforeEach(resetDatabase);

	test("only a current client can claim, and older clients are blocked after", async () => {
		const { userId, cookie } = await createSignedInUser("f@sealed.test");
		const outdated = await callApi({
			path: "/vault/format/claim",
			cookie,
			clientVersion: 1,
		});

		expect(outdated.status).toBe(409);
		expect(await readStatus(claimFormat(cookie))).toBe(204);
		expect(await readStatus(claimFormat(cookie))).toBe(204);

		const user = await UserModel.findById(userId).lean();

		expect(user?.minClientVersion).toBe(2);
		expect(
			await readStatus(
				callApi({
					method: "GET",
					path: "/vault",
					cookie,
					clientVersion: 1,
				}),
			),
		).toBe(409);
	});

	test("new-format writes need a claimed account, and old-format bodies are refused", async () => {
		const { cookie } = await createSignedInUser("g@sealed.test");
		const early = await callApi({
			path: "/vault/passwords",
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: {
				id: new Types.ObjectId().toString(),
				encryptionVersion: 2,
				encryptedData: "sealed",
				iv: "iv",
				categoryId: null,
			},
		});

		expect(early.status).toBe(409);

		await claimFormat(cookie);

		expect(
			await readStatus(
				callApi({
					path: "/vault/passwords",
					cookie,
					clientVersion: CURRENT_CLIENT,
					body: {
						encryptedData: "ciphertext",
						iv: "iv",
						metadata: {
							categoryId: null,
							tags: [],
							favorite: false,
							passwordStrength: 0,
							isCompromised: false,
							isReused: false,
						},
					},
				}),
			),
		).toBe(400);
		expect(
			await readStatus(
				callApi({
					path: "/vault/categories",
					cookie,
					clientVersion: CURRENT_CLIENT,
					body: { name: "Travel" },
				}),
			),
		).toBe(400);

		const entry = await createSealedEntry({ cookie });
		const stored = await readStoredEntry(entry.id);

		expect(stored?.encryptionVersion).toBe(2);
		expect(stored?.tags).toBeUndefined();
		expect(stored?.favorite).toBeUndefined();
		expect(stored?.passwordChangedAt).toBeUndefined();
	});

	test("a new-format edit needs the revision and drops old plaintext", async () => {
		const { userId, cookie } = await createSignedInUser("h@sealed.test");
		const legacy = await createLegacyEntry(userId);

		await claimFormat(cookie);

		const update = (expectedRevision?: number) =>
			callApi({
				method: "PUT",
				path: `/vault/passwords/${legacy.id}`,
				cookie,
				clientVersion: CURRENT_CLIENT,
				body: {
					encryptionVersion: 2,
					encryptedData: "sealed",
					iv: "iv",
					categoryId: null,
					...(expectedRevision === undefined
						? {}
						: { expectedRevision }),
				},
			});

		expect(await readStatus(update())).toBe(400);
		expect(await readStatus(update(0))).toBe(200);

		const stored = await readStoredEntry(legacy.id);

		expect(stored?.encryptionVersion).toBe(2);
		expect(stored?.tags).toBeUndefined();
		expect(stored?.passwordStrength).toBeUndefined();
		expect(stored?.revision).toBe(1);
	});
});

describe("moving an account to the new format", () => {
	beforeEach(resetDatabase);

	test("re-seals what is unchanged and skips what changed meanwhile", async () => {
		const { userId, cookie } = await createSignedInUser("i@sealed.test");
		const unchanged = await createLegacyEntry(userId);
		const edited = await createLegacyEntry(userId);
		const category = await CategoryModel.create({
			userId,
			name: "Finance",
			icon: "💳",
			color: "#10B981",
		});
		const stranger = await createSignedInUser("j@sealed.test");
		const foreign = await createLegacyEntry(stranger.userId);

		await PasswordEntryModel.updateOne(
			{ _id: edited.id },
			{ $inc: { revision: 1 } },
		);
		await claimFormat(cookie);

		const migrate = () =>
			callApi({
				path: "/vault/format/migrate",
				cookie,
				clientVersion: CURRENT_CLIENT,
				body: {
					entries: [unchanged, edited, foreign].map(({ id }) => ({
						id,
						expectedRevision: 0,
						encryptedData: "sealed",
						iv: "iv",
					})),
					categories: [
						{
							id: category._id.toString(),
							expectedRevision: 0,
							encryptedData: "sealed",
							iv: "iv",
						},
					],
				},
			});
		const firstResponse = await migrate();
		const first = (await firstResponse.json()) as {
			migratedCount: number;
			skippedCount: number;
		};

		expect(first).toEqual({ migratedCount: 2, skippedCount: 2 });

		const [storedUnchanged, storedEdited, storedForeign, storedCategory] =
			await Promise.all([
				readStoredEntry(unchanged.id),
				readStoredEntry(edited.id),
				readStoredEntry(foreign.id),
				CategoryModel.findById(category._id).lean(),
			]);

		expect(storedUnchanged?.encryptionVersion).toBe(2);
		expect(storedUnchanged?.encryptedData).toBe("sealed");
		expect(storedUnchanged?.tags).toBeUndefined();
		expect(storedUnchanged?.revision).toBe(1);
		expect(storedEdited?.encryptionVersion).toBe(1);
		expect(storedForeign?.encryptedData).toBe("ciphertext");
		expect(storedCategory?.encryptionVersion).toBe(2);
		expect(storedCategory?.name).toBeUndefined();

		const secondResponse = await migrate();
		const second = (await secondResponse.json()) as {
			migratedCount: number;
		};

		expect(second.migratedCount).toBe(0);
	});

	test("is refused before the account is claimed", async () => {
		const { userId, cookie } = await createSignedInUser("k@sealed.test");
		const entry = await createLegacyEntry(userId);
		const response = await callApi({
			path: "/vault/format/migrate",
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: {
				entries: [
					{
						id: entry.id,
						expectedRevision: 0,
						encryptedData: "sealed",
						iv: "iv",
					},
				],
				categories: [],
			},
		});

		expect(response.status).toBe(409);
	});
});

describe("re-sealing a single entry", () => {
	beforeEach(resetDatabase);

	test("applies at the expected revision only and leaves the edit time alone", async () => {
		const { cookie } = await createSignedInUser("l@sealed.test");

		await claimFormat(cookie);

		const entry = await createSealedEntry({ cookie });
		const before = await readStoredEntry(entry.id);
		const reseal = (expectedRevision: number) =>
			callApi({
				method: "PATCH",
				path: "/vault/passwords/payload",
				cookie,
				clientVersion: CURRENT_CLIENT,
				body: {
					changes: [
						{
							id: entry.id,
							expectedRevision,
							encryptedData: "used",
							iv: "iv",
						},
					],
				},
			});
		const appliedResponse = await reseal(0);
		const applied = (await appliedResponse.json()) as {
			updatedCount: number;
		};
		const staleResponse = await reseal(0);
		const stale = (await staleResponse.json()) as {
			skippedCount: number;
		};
		const after = await readStoredEntry(entry.id);

		expect(applied.updatedCount).toBe(1);
		expect(stale.skippedCount).toBe(1);
		expect(after?.encryptedData).toBe("used");
		expect(after?.updatedAt.getTime()).toBe(before?.updatedAt.getTime());
	});
});

describe("categories in the new format", () => {
	beforeEach(resetDatabase);

	test("are created with the client's id and keep no plaintext", async () => {
		const { cookie } = await createSignedInUser("m@sealed.test");

		await claimFormat(cookie);

		const id = new Types.ObjectId().toString();
		const create = () =>
			callApi({
				path: "/vault/categories",
				cookie,
				clientVersion: CURRENT_CLIENT,
				body: {
					id,
					encryptionVersion: 2,
					encryptedData: "sealed",
					iv: "iv",
				},
			});

		expect(await readStatus(create())).toBe(201);
		expect(await readStatus(create())).toBe(409);
		expect(
			await readStatus(
				callApi({
					method: "PUT",
					path: `/vault/categories/${id}`,
					cookie,
					clientVersion: CURRENT_CLIENT,
					body: {
						encryptionVersion: 2,
						order: 4,
						expectedRevision: 0,
					},
				}),
			),
		).toBe(200);

		const stored = await CategoryModel.findById(id).lean();

		expect(stored?.encryptedData).toBe("sealed");
		expect(stored?.order).toBe(4);
		expect(stored?.name).toBeUndefined();
	});
});

describe("a claimed account that isn't fully moved yet", () => {
	beforeEach(resetDatabase);

	test("a reorder can't strip an old-format category", async () => {
		const { userId, cookie } = await createSignedInUser("o@sealed.test");
		const category = await CategoryModel.create({
			userId,
			name: "Finance",
			icon: "💳",
			color: "#10B981",
		});

		await claimFormat(cookie);

		const reorder = await callApi({
			method: "PUT",
			path: `/vault/categories/${category._id.toString()}`,
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: { encryptionVersion: 2, order: 3, expectedRevision: 0 },
		});
		const stored = await CategoryModel.findById(category._id).lean();

		expect(reorder.status).toBe(409);
		expect(stored?.name).toBe("Finance");
		expect(stored?.encryptionVersion).toBe(1);
	});

	test("the old plaintext routes are gone", async () => {
		const { cookie } = await createSignedInUser("p@sealed.test");

		await claimFormat(cookie);

		const entry = await createSealedEntry({ cookie });
		const responses = await Promise.all([
			callApi({
				method: "PATCH",
				path: `/vault/passwords/${entry.id}/used`,
				cookie,
				clientVersion: CURRENT_CLIENT,
			}),
			callApi({
				method: "PATCH",
				path: "/vault/passwords/breach",
				cookie,
				clientVersion: CURRENT_CLIENT,
				body: { changes: [{ id: entry.id, isCompromised: true }] },
			}),
		]);
		const stored = await readStoredEntry(entry.id);

		expect(responses.map(({ status }) => status)).toEqual([404, 404]);
		expect(stored?.lastUsedAt).toBeUndefined();
		expect(stored?.isCompromised).toBeUndefined();
	});

	test("an upper-case id is refused so the record stays readable", async () => {
		const { cookie } = await createSignedInUser("q@sealed.test");

		await claimFormat(cookie);

		expect(
			await readStatus(
				callApi({
					path: "/vault/passwords",
					cookie,
					clientVersion: CURRENT_CLIENT,
					body: {
						id: new Types.ObjectId().toString().toUpperCase(),
						encryptionVersion: 2,
						encryptedData: "sealed",
						iv: "iv",
						categoryId: null,
					},
				}),
			),
		).toBe(400);
	});
});

describe("the home layout", () => {
	const readLayout = async (cookie: string) => {
		const response = await callApi({
			method: "GET",
			path: "/vault",
			cookie,
			clientVersion: CURRENT_CLIENT,
		});
		const { layout } = (await response.json()) as {
			layout: Record<string, string[]>;
		};

		return layout;
	};

	const saveLayout = ({
		cookie,
		containerId,
		ids,
	}: {
		cookie: string;
		containerId: string;
		ids: string[];
	}) =>
		callApi({
			method: "PUT",
			path: "/vault/layout",
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: { containerId, ids },
		});

	test("saves the order of the home grid and of a folder", async () => {
		const { cookie } = await createSignedInUser("layout@sealed.test");

		await claimFormat(cookie);

		const folderId = await createSealedCategory(cookie);
		const first = new Types.ObjectId().toString();
		const second = new Types.ObjectId().toString();

		expect(await readLayout(cookie)).toEqual({});
		expect(
			await readStatus(
				saveLayout({
					cookie,
					containerId: "root",
					ids: [second, folderId, first],
				}),
			),
		).toBe(204);
		expect(
			await readStatus(
				saveLayout({ cookie, containerId: folderId, ids: [first] }),
			),
		).toBe(204);
		expect(await readLayout(cookie)).toEqual({
			root: [second, folderId, first],
			[folderId]: [first],
		});
	});

	test("refuses someone else's folder and forgets a deleted one", async () => {
		const owner = await createSignedInUser("layout-owner@sealed.test");
		const other = await createSignedInUser("layout-other@sealed.test");

		await claimFormat(owner.cookie);
		await claimFormat(other.cookie);

		const folderId = await createSealedCategory(owner.cookie);

		expect(
			await readStatus(
				saveLayout({
					cookie: other.cookie,
					containerId: folderId,
					ids: [],
				}),
			),
		).toBe(404);

		await saveLayout({
			cookie: owner.cookie,
			containerId: folderId,
			ids: [],
		});
		await callApi({
			method: "DELETE",
			path: `/vault/categories/${folderId}`,
			cookie: owner.cookie,
			clientVersion: CURRENT_CLIENT,
		});

		expect(await readLayout(owner.cookie)).toEqual({});
	});
});

describe("moving entries in bulk", () => {
	beforeEach(resetDatabase);

	const moveEntries = ({
		cookie,
		changes,
	}: {
		cookie: string;
		changes: {
			id: string;
			expectedRevision: number;
			categoryId: string | null;
		}[];
	}) =>
		callApi({
			method: "PATCH",
			path: "/vault/passwords/category",
			cookie,
			clientVersion: CURRENT_CLIENT,
			body: {
				changes: changes.map((change) => ({
					...change,
					encryptedData: "moved",
					iv: "iv",
				})),
			},
		});

	test("moves several entries into a folder and back out", async () => {
		const { cookie } = await createSignedInUser("move@sealed.test");

		await claimFormat(cookie);

		const folderId = await createSealedCategory(cookie);
		const first = await createSealedEntry({ cookie });
		const second = await createSealedEntry({ cookie });
		const response = await moveEntries({
			cookie,
			changes: [first, second].map(({ id }) => ({
				id,
				expectedRevision: 0,
				categoryId: folderId,
			})),
		});

		expect(await response.json()).toMatchObject({
			updatedCount: 2,
			skippedCount: 0,
			entries: [
				{ id: first.id, revision: 1 },
				{ id: second.id, revision: 1 },
			],
		});

		const moved = await readStoredEntry(first.id);

		expect(moved?.categoryId?.toString()).toBe(folderId);
		expect(moved?.encryptedData).toBe("moved");
		expect(moved?.revision).toBe(1);

		await moveEntries({
			cookie,
			changes: [{ id: first.id, expectedRevision: 1, categoryId: null }],
		});

		const movedBack = await readStoredEntry(first.id);

		expect(movedBack?.categoryId).toBeUndefined();
	});

	test("skips an entry that changed since it was read", async () => {
		const { cookie } = await createSignedInUser("move-stale@sealed.test");

		await claimFormat(cookie);

		const folderId = await createSealedCategory(cookie);
		const entry = await createSealedEntry({ cookie });
		const response = await moveEntries({
			cookie,
			changes: [
				{ id: entry.id, expectedRevision: 3, categoryId: folderId },
			],
		});

		expect(await response.json()).toMatchObject({
			updatedCount: 0,
			skippedCount: 1,
		});
		const unchanged = await readStoredEntry(entry.id);

		expect(unchanged?.categoryId).toBeUndefined();
	});

	test("refuses someone else's folder and leaves their entries alone", async () => {
		const owner = await createSignedInUser("move-owner@sealed.test");
		const other = await createSignedInUser("move-other@sealed.test");

		await claimFormat(owner.cookie);
		await claimFormat(other.cookie);

		const foreignFolderId = await createSealedCategory(other.cookie);
		const ownEntry = await createSealedEntry({ cookie: owner.cookie });
		const foreignEntry = await createSealedEntry({ cookie: other.cookie });
		const refused = await moveEntries({
			cookie: owner.cookie,
			changes: [
				{
					id: ownEntry.id,
					expectedRevision: 0,
					categoryId: foreignFolderId,
				},
			],
		});

		expect(refused.status).toBe(400);
		expect(await readErrorCode(refused)).toBe("INVALID_CATEGORY");

		const stolen = await moveEntries({
			cookie: owner.cookie,
			changes: [
				{ id: foreignEntry.id, expectedRevision: 0, categoryId: null },
			],
		});

		expect(await stolen.json()).toEqual({
			updatedCount: 0,
			skippedCount: 1,
			entries: [],
		});
		const untouched = await readStoredEntry(foreignEntry.id);

		expect(untouched?.encryptedData).toBe("sealed");
	});
});
