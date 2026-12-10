import { type getVault, settingsSchema } from "secure-service";
import { z } from "zod";

const OFFLINE_COPY_SUFFIX = " (edited offline)";

const sealedPayloadSchema = z.object({
	encryptionVersion: z.literal(2),
	keyEpoch: z.number(),
	encryptedData: z.string(),
	iv: z.string(),
	categoryId: z.string().nullable(),
});

const operationBaseSchema = z.object({
	id: z.string(),
	userId: z.string(),
	entryId: z.string(),
	createdAt: z.string(),
});

const operationSchema = z.discriminatedUnion("kind", [
	operationBaseSchema.extend({
		kind: z.literal("create"),
		baseRevision: z.null(),
		payload: sealedPayloadSchema,
	}),
	operationBaseSchema.extend({
		kind: z.literal("update"),
		baseRevision: z.number(),
		payload: sealedPayloadSchema,
		conflictCopyId: z.string(),
	}),
	operationBaseSchema.extend({
		kind: z.literal("trash"),
		baseRevision: z.number(),
		payload: z.null(),
	}),
]);

const settingsChangesSchema = settingsSchema.partial();

const outboxRecordSchema = z.object({
	userId: z.string(),
	operations: z.array(operationSchema),
	settings: settingsChangesSchema.optional(),
});

const parseOutboxRecord = ({
	record,
	userId,
}: {
	record: unknown;
	userId: string;
}) => {
	if (record === undefined) {
		return { operations: [], settings: {} };
	}

	const outbox = outboxRecordSchema.parse(record);

	if (outbox.userId !== userId) {
		return { operations: [], settings: {} };
	}

	return { operations: outbox.operations, settings: outbox.settings ?? {} };
};

const readOutboxOperations = (source: { record: unknown; userId: string }) =>
	parseOutboxRecord(source).operations;

const readOutboxSettings = (source: { record: unknown; userId: string }) =>
	parseOutboxRecord(source).settings;

const hasSettingsChanges = (settings: z.infer<typeof settingsChangesSchema>) =>
	Object.keys(settings).length > 0;

const countOutboxChanges = ({
	operations,
	settings,
}: ReturnType<typeof parseOutboxRecord>) =>
	operations.length + (hasSettingsChanges(settings) ? 1 : 0);

const applyQueuedSettings = <
	User extends { settings: z.infer<typeof settingsSchema> },
>({
	user,
	settings,
}: {
	user: User;
	settings: z.infer<typeof settingsChangesSchema>;
}) =>
	hasSettingsChanges(settings)
		? { ...user, settings: { ...user.settings, ...settings } }
		: user;

const findLastForEntry = ({
	operations,
	entryId,
}: {
	operations: z.infer<typeof operationSchema>[];
	entryId: string;
}) => operations.findLast((operation) => operation.entryId === entryId);

const queueUpdate = ({
	operations,
	next,
}: {
	operations: z.infer<typeof operationSchema>[];
	next: Extract<z.infer<typeof operationSchema>, { kind: "update" }>;
}) => {
	const last = findLastForEntry({ operations, entryId: next.entryId });

	if (!last || last.kind === "trash") {
		return [...operations, next];
	}

	return operations.map((operation) =>
		operation === last ? { ...last, payload: next.payload } : operation,
	);
};

const queueTrash = ({
	operations,
	next,
}: {
	operations: z.infer<typeof operationSchema>[];
	next: Extract<z.infer<typeof operationSchema>, { kind: "trash" }>;
}) => {
	const forEntry = operations.filter(
		(operation) => operation.entryId === next.entryId,
	);

	if (forEntry.some((operation) => operation.kind === "create")) {
		return operations.filter(
			(operation) => operation.entryId !== next.entryId,
		);
	}

	if (forEntry.at(-1)?.kind === "trash") {
		return operations;
	}

	return [...operations, next];
};

const queueOperation = ({
	operations,
	next,
}: {
	operations: z.infer<typeof operationSchema>[];
	next: z.infer<typeof operationSchema>;
}) => {
	if (next.kind === "update") {
		return queueUpdate({ operations, next });
	}

	if (next.kind === "trash") {
		return queueTrash({ operations, next });
	}

	return [...operations, next];
};

const settleOperation = ({
	operations,
	operationId,
	revision,
}: {
	operations: z.infer<typeof operationSchema>[];
	operationId: string;
	revision: number | null;
}) => {
	const settled = operations.find(
		(operation) => operation.id === operationId,
	);

	return operations.flatMap((operation) => {
		if (operation === settled) {
			return [];
		}

		if (
			revision === null ||
			operation.entryId !== settled?.entryId ||
			operation.kind === "create"
		) {
			return [operation];
		}

		return [{ ...operation, baseRevision: revision }];
	});
};

const toSyncOutcome = ({
	kind,
	code,
}: {
	kind: z.infer<typeof operationSchema>["kind"];
	code: string | null;
}) => {
	if (code === null) {
		return "applied";
	}

	if (kind === "create" && code === "ID_TAKEN") {
		return "applied";
	}

	if (kind !== "trash" && code === "INVALID_CATEGORY") {
		return "retryWithoutCategory";
	}

	if (kind === "update" && code === "REVISION_CONFLICT") {
		return "keepBothChanged";
	}

	if (kind === "update" && code === "NOT_FOUND") {
		return "keepBothDeleted";
	}

	if (kind === "trash" && code === "REVISION_CONFLICT") {
		return "skipped";
	}

	if (kind === "trash" && code === "NOT_FOUND") {
		return "applied";
	}

	return "failed";
};

const toOfflineCopyTitle = (title: string) => `${title}${OFFLINE_COPY_SUFFIX}`;

const toQueuedEntry = (
	operation: Extract<z.infer<typeof operationSchema>, { kind: "create" }>,
) => ({
	id: operation.entryId,
	revision: 0,
	...operation.payload,
	tags: [],
	favorite: false,
	passwordStrength: 0,
	isCompromised: false,
	isReused: false,
	createdAt: operation.createdAt,
	updatedAt: operation.createdAt,
	lastUsedAt: null,
	passwordChangedAt: null,
	deletedAt: null,
});

const applyOperation = ({
	passwords,
	operation,
}: {
	passwords: Awaited<ReturnType<typeof getVault>>["passwords"];
	operation: z.infer<typeof operationSchema>;
}) => {
	if (operation.kind === "create") {
		return [
			toQueuedEntry(operation),
			...passwords.filter((entry) => entry.id !== operation.entryId),
		];
	}

	return passwords.map((entry) => {
		if (entry.id !== operation.entryId) {
			return entry;
		}

		return operation.kind === "update"
			? { ...entry, ...operation.payload, updatedAt: operation.createdAt }
			: { ...entry, deletedAt: operation.createdAt };
	});
};

const applyOutbox = ({
	vault,
	operations,
	includeDeleted,
}: {
	vault: Awaited<ReturnType<typeof getVault>>;
	operations: z.infer<typeof operationSchema>[];
	includeDeleted: boolean;
}) => {
	const passwords = operations.reduce(
		(current, operation) =>
			applyOperation({ passwords: current, operation }),
		vault.passwords,
	);

	return {
		...vault,
		passwords: includeDeleted
			? passwords
			: passwords.filter((entry) => entry.deletedAt === null),
	};
};

export {
	applyOutbox,
	applyQueuedSettings,
	countOutboxChanges,
	hasSettingsChanges,
	outboxRecordSchema,
	queueOperation,
	readOutboxOperations,
	parseOutboxRecord,
	readOutboxSettings,
	settleOperation,
	toOfflineCopyTitle,
	toSyncOutcome,
};
