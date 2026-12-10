import { describe, expect, test } from "bun:test";
import { settingsSchema } from "secure-service";

import {
	applyOutbox,
	applyQueuedSettings,
	countOutboxChanges,
	parseOutboxRecord,
	queueOperation,
	readOutboxOperations,
	readOutboxSettings,
	settleOperation,
	toOfflineCopyTitle,
	toSyncOutcome,
} from "../src/service/offlineOutbox";

const USER_ID = "user-1";

const toPayload = (encryptedData: string) => ({
	encryptionVersion: 2 as const,
	keyEpoch: 1,
	encryptedData,
	iv: `iv-${encryptedData}`,
	categoryId: null,
});

const toCreate = ({ id, entryId }: { id: string; entryId: string }) => ({
	id,
	userId: USER_ID,
	kind: "create" as const,
	entryId,
	baseRevision: null,
	payload: toPayload(`${id}-sealed`),
	createdAt: "2026-12-01T10:00:00.000Z",
});

const toUpdate = ({
	id,
	entryId,
	baseRevision,
}: {
	id: string;
	entryId: string;
	baseRevision: number;
}) => ({
	id,
	userId: USER_ID,
	kind: "update" as const,
	entryId,
	baseRevision,
	payload: toPayload(`${id}-sealed`),
	conflictCopyId: `${id}-copy`,
	createdAt: "2026-12-01T11:00:00.000Z",
});

const toTrash = ({
	id,
	entryId,
	baseRevision,
}: {
	id: string;
	entryId: string;
	baseRevision: number;
}) => ({
	id,
	userId: USER_ID,
	kind: "trash" as const,
	entryId,
	baseRevision,
	payload: null,
	createdAt: "2026-12-01T12:00:00.000Z",
});

const queueAll = (operations: Parameters<typeof queueOperation>[0]["next"][]) =>
	operations.reduce<Parameters<typeof queueOperation>[0]["operations"]>(
		(queued, next) => queueOperation({ operations: queued, next }),
		[],
	);

const toServerEntry = ({
	id,
	revision,
	deletedAt = null,
}: {
	id: string;
	revision: number;
	deletedAt?: string | null;
}) => ({
	id,
	revision,
	encryptionVersion: 2,
	keyEpoch: 1,
	encryptedData: `${id}-server`,
	iv: `iv-${id}`,
	categoryId: null,
	tags: [],
	favorite: false,
	passwordStrength: 0,
	isCompromised: false,
	isReused: false,
	createdAt: "2026-11-01T00:00:00.000Z",
	updatedAt: "2026-11-01T00:00:00.000Z",
	lastUsedAt: null,
	passwordChangedAt: null,
	deletedAt,
});

describe("queueing offline changes", () => {
	test("keeps changes to different entries in the order they were made", () => {
		const queued = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toCreate({ id: "b", entryId: "new" }),
			toTrash({ id: "c", entryId: "bank", baseRevision: 1 }),
		]);

		expect(queued.map(({ id }) => id)).toEqual(["a", "b", "c"]);
	});

	test("folds an edit of a new entry into its create", () => {
		const queued = queueAll([
			toCreate({ id: "a", entryId: "new" }),
			toUpdate({ id: "b", entryId: "new", baseRevision: 0 }),
		]);

		expect(queued).toHaveLength(1);
		expect(queued[0]?.kind).toBe("create");
		expect(queued[0]?.id).toBe("a");
		expect(queued[0]?.payload?.encryptedData).toBe("b-sealed");
	});

	test("keeps the earliest base revision and the latest edit", () => {
		const queued = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toUpdate({ id: "b", entryId: "github", baseRevision: 4 }),
			toUpdate({ id: "c", entryId: "github", baseRevision: 5 }),
		]);

		expect(queued).toHaveLength(1);
		expect(queued[0]?.baseRevision).toBe(3);
		expect(queued[0]?.payload?.encryptedData).toBe("c-sealed");
	});

	test("drops a new entry that went to trash before it synced", () => {
		const queued = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toCreate({ id: "b", entryId: "new" }),
			toUpdate({ id: "c", entryId: "new", baseRevision: 0 }),
			toTrash({ id: "d", entryId: "new", baseRevision: 0 }),
		]);

		expect(queued.map(({ id }) => id)).toEqual(["a"]);
	});

	test("keeps an edit before a trash, and a second trash changes nothing", () => {
		const queued = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toTrash({ id: "b", entryId: "github", baseRevision: 3 }),
			toTrash({ id: "c", entryId: "github", baseRevision: 3 }),
		]);

		expect(queued.map(({ kind }) => kind)).toEqual(["update", "trash"]);
	});
});

describe("settling a synced change", () => {
	test("removes it and moves later changes of the entry onto the new revision", () => {
		const queued = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toUpdate({ id: "b", entryId: "bank", baseRevision: 7 }),
			toTrash({ id: "c", entryId: "github", baseRevision: 3 }),
		]);

		const settled = settleOperation({
			operations: queued,
			operationId: "a",
			revision: 4,
		});

		expect(
			settled.map(({ id, baseRevision }) => ({ id, baseRevision })),
		).toEqual([
			{ id: "b", baseRevision: 7 },
			{ id: "c", baseRevision: 4 },
		]);
	});

	test("leaves later changes on the old revision when the server kept its own version", () => {
		const queued = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toTrash({ id: "b", entryId: "github", baseRevision: 3 }),
		]);

		const settled = settleOperation({
			operations: queued,
			operationId: "a",
			revision: null,
		});

		expect(settled).toEqual(queued.slice(1));
	});
});

describe("copies kept after a conflict", () => {
	test("keep the copy id of the first edit through coalescing", () => {
		const [queued] = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
			toUpdate({ id: "b", entryId: "github", baseRevision: 4 }),
		]);

		expect(queued?.kind === "update" && queued.conflictCopyId).toBe(
			"a-copy",
		);
	});

	test("are created once when the same conflict is settled twice", () => {
		const [queued] = queueAll([
			toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
		]);
		const serverIds = new Set<string>();

		const settleConflict = () => {
			if (queued?.kind !== "update") {
				throw new Error("Expected a queued edit");
			}

			const code = serverIds.has(queued.conflictCopyId)
				? "ID_TAKEN"
				: null;

			serverIds.add(queued.conflictCopyId);

			return {
				edit: toSyncOutcome({
					kind: "update",
					code: "REVISION_CONFLICT",
				}),
				copy: toSyncOutcome({ kind: "create", code }),
			};
		};

		expect([settleConflict(), settleConflict()]).toEqual([
			{ edit: "keepBothChanged", copy: "applied" },
			{ edit: "keepBothChanged", copy: "applied" },
		]);
		expect([...serverIds]).toEqual(["a-copy"]);
	});

	test("are required on every queued edit", () => {
		const withoutCopyId = {
			id: "a",
			userId: USER_ID,
			kind: "update",
			entryId: "github",
			baseRevision: 3,
			payload: toPayload("a-sealed"),
			createdAt: "2026-12-01T11:00:00.000Z",
		};

		expect(() =>
			readOutboxOperations({
				record: { userId: USER_ID, operations: [withoutCopyId] },
				userId: USER_ID,
			}),
		).toThrow();
	});
});

describe("deciding what a sync answer means", () => {
	test("an accepted change is applied", () => {
		for (const kind of ["create", "update", "trash"] as const) {
			expect(toSyncOutcome({ kind, code: null })).toBe("applied");
		}
	});

	test("an edit of an entry changed elsewhere keeps both versions", () => {
		expect(
			toSyncOutcome({ kind: "update", code: "REVISION_CONFLICT" }),
		).toBe("keepBothChanged");
		expect(toOfflineCopyTitle("Github")).toBe("Github (edited offline)");
	});

	test("an edit of an entry deleted elsewhere becomes a new entry", () => {
		expect(toSyncOutcome({ kind: "update", code: "NOT_FOUND" })).toBe(
			"keepBothDeleted",
		);
	});

	test("a trash of an entry changed elsewhere is skipped", () => {
		expect(
			toSyncOutcome({ kind: "trash", code: "REVISION_CONFLICT" }),
		).toBe("skipped");
		expect(toSyncOutcome({ kind: "trash", code: "NOT_FOUND" })).toBe(
			"applied",
		);
	});

	test("a create the server already has counts as applied", () => {
		expect(toSyncOutcome({ kind: "create", code: "ID_TAKEN" })).toBe(
			"applied",
		);
	});

	test("a category deleted elsewhere drops the category", () => {
		expect(
			toSyncOutcome({ kind: "update", code: "INVALID_CATEGORY" }),
		).toBe("retryWithoutCategory");
	});

	test("anything else stops the sync", () => {
		expect(toSyncOutcome({ kind: "update", code: "OFFLINE" })).toBe(
			"failed",
		);
		expect(toSyncOutcome({ kind: "create", code: "UNKNOWN" })).toBe(
			"failed",
		);
	});
});

describe("showing queued changes over a saved vault", () => {
	const vault = {
		passwords: [
			toServerEntry({ id: "github", revision: 3 }),
			toServerEntry({ id: "bank", revision: 1 }),
		],
		categories: [],
		layout: {},
	};

	const operations = queueAll([
		toUpdate({ id: "a", entryId: "github", baseRevision: 3 }),
		toCreate({ id: "b", entryId: "new" }),
		toTrash({ id: "c", entryId: "bank", baseRevision: 1 }),
	]);

	test("replays the sealed payloads and hides trashed entries", () => {
		const shown = applyOutbox({
			vault,
			operations,
			includeDeleted: false,
		});

		expect(
			shown.passwords.map(({ id, encryptedData, revision }) => ({
				id,
				encryptedData,
				revision,
			})),
		).toEqual([
			{ id: "new", encryptedData: "b-sealed", revision: 0 },
			{ id: "github", encryptedData: "a-sealed", revision: 3 },
		]);
	});

	test("keeps trashed entries in the full vault with their trash time", () => {
		const shown = applyOutbox({ vault, operations, includeDeleted: true });

		expect(shown.passwords.find(({ id }) => id === "bank")?.deletedAt).toBe(
			"2026-12-01T12:00:00.000Z",
		);
	});

	test("never duplicates a create the server already has", () => {
		const synced = {
			...vault,
			passwords: [
				...vault.passwords,
				toServerEntry({ id: "new", revision: 0 }),
			],
		};

		const shown = applyOutbox({
			vault: synced,
			operations,
			includeDeleted: true,
		});

		expect(shown.passwords.filter(({ id }) => id === "new")).toHaveLength(
			1,
		);
	});
});

describe("reading the outbox", () => {
	test("is empty before anything was queued and for another account", () => {
		expect(
			readOutboxOperations({ record: undefined, userId: USER_ID }),
		).toEqual([]);
		expect(
			readOutboxOperations({
				record: { userId: "someone-else", operations: [] },
				userId: USER_ID,
			}),
		).toEqual([]);
	});

	test("refuses a record that isn't an outbox", () => {
		expect(() =>
			readOutboxOperations({
				record: { plaintext: "hunter2" },
				userId: USER_ID,
			}),
		).toThrow();
	});
});

describe("queued settings", () => {
	test("an outbox saved before settings could queue reads as no settings", () => {
		expect(
			readOutboxSettings({
				record: { userId: USER_ID, operations: [] },
				userId: USER_ID,
			}),
		).toEqual({});
	});

	test("another account's settings are ignored", () => {
		expect(
			readOutboxSettings({
				record: {
					userId: "someone-else",
					operations: [],
					settings: { vaultLayout: "home" },
				},
				userId: USER_ID,
			}),
		).toEqual({});
	});

	test("settings count as one change next to the queued entries", () => {
		const outbox = parseOutboxRecord({
			record: {
				userId: USER_ID,
				operations: [toCreate({ id: "op-1", entryId: "new" })],
				settings: { vaultLayout: "home", theme: "dark" },
			},
			userId: USER_ID,
		});

		expect(countOutboxChanges(outbox)).toBe(2);
		expect(countOutboxChanges({ operations: [], settings: {} })).toBe(0);
	});

	test("queued settings show over the saved account settings", () => {
		const user = {
			id: USER_ID,
			settings: settingsSchema.parse({ theme: "light" }),
		};
		const shown = applyQueuedSettings({
			user,
			settings: { vaultLayout: "home" },
		});

		expect(shown.settings.vaultLayout).toBe("home");
		expect(shown.settings.theme).toBe("light");
		expect(shown.id).toBe(USER_ID);
	});
});
