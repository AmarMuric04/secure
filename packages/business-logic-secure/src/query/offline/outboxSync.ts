import type { QueryClient } from "@tanstack/react-query";
import {
	createPasswordEntry,
	deletePasswordEntry,
	isOfflineError,
	readErrorCause,
	updatePasswordEntry,
	updateProfile,
} from "secure-service";

import {
	hasSettingsChanges,
	settleOperation,
	toOfflineCopyTitle,
	toSyncOutcome,
} from "../../service/offlineOutbox";
import { sealEntryCopy } from "../../service/vaultEntries";
import { getVaultGeneration, isVaultOpen } from "../../vaultSession";
import { sessionQueryOptions } from "../auth/queryOptions";
import { vaultQueryOptions } from "../vault/queryOptions";
import {
	readQueuedOperations,
	readQueuedSettings,
	withLock,
	withOutboxLock,
	writeOutbox,
	writeQueuedSettings,
} from "./outbox";

const OUTBOX_SYNC_LOCK = "secure:outbox-sync";

const sendAsQueued = async ({
	operation,
	categoryId,
}: {
	operation: Awaited<ReturnType<typeof readQueuedOperations>>[number];
	categoryId: string | null;
}) => {
	if (operation.kind === "create") {
		await createPasswordEntry({
			id: operation.entryId,
			...operation.payload,
			categoryId,
		});

		return null;
	}

	if (operation.kind === "update") {
		const { password } = await updatePasswordEntry({
			id: operation.entryId,
			...operation.payload,
			categoryId,
			expectedRevision: operation.baseRevision,
		});

		return password.revision;
	}

	await deletePasswordEntry({
		id: operation.entryId,
		isPermanent: false,
		expectedRevision: operation.baseRevision,
	});

	return null;
};

const sendCopy = async (
	copy: Awaited<ReturnType<typeof sealEntryCopy>>["copy"],
) => {
	try {
		await createPasswordEntry(copy);

		return "applied";
	} catch (error) {
		const outcome = toSyncOutcome({
			kind: "create",
			code: readErrorCause(error)?.code ?? "UNKNOWN",
		});

		if (outcome === "failed") {
			throw error;
		}

		return outcome;
	}
};

const createCopy = async (
	copy: Awaited<ReturnType<typeof sealEntryCopy>>["copy"],
) => {
	if ((await sendCopy(copy)) === "retryWithoutCategory") {
		await sendCopy({ ...copy, categoryId: null });
	}
};

const keepOfflineCopy = async ({
	operation,
	reason,
}: {
	operation: Extract<
		Awaited<ReturnType<typeof readQueuedOperations>>[number],
		{ kind: "update" }
	>;
	reason: "changed" | "deleted";
}) => {
	const { title, copy } = await sealEntryCopy({
		entryId: operation.entryId,
		copyId: operation.conflictCopyId,
		sealed: operation.payload,
		toTitle: toOfflineCopyTitle,
	});

	await createCopy(copy);

	return { reason, title, copyTitle: toOfflineCopyTitle(title) };
};

const readEntryTitle = async ({
	queryClient,
	entryId,
}: {
	queryClient: QueryClient;
	entryId: string;
}) => {
	const vault = await queryClient.fetchQuery(
		vaultQueryOptions({
			includeDeleted: true,
			generation: getVaultGeneration(),
		}),
	);

	return vault.passwords.find((entry) => entry.id === entryId)?.title ?? null;
};

const sendKeepingCategory = async (
	operation: Awaited<ReturnType<typeof readQueuedOperations>>[number],
) => {
	const categoryId = operation.payload?.categoryId ?? null;

	try {
		return await sendAsQueued({ operation, categoryId });
	} catch (error) {
		const outcome = toSyncOutcome({
			kind: operation.kind,
			code: readErrorCause(error)?.code ?? "UNKNOWN",
		});

		if (outcome !== "retryWithoutCategory" || categoryId === null) {
			throw error;
		}

		return sendAsQueued({ operation, categoryId: null });
	}
};

const resolveRefusal = async ({
	queryClient,
	operation,
	error,
}: {
	queryClient: QueryClient;
	operation: Awaited<ReturnType<typeof readQueuedOperations>>[number];
	error: unknown;
}) => {
	const outcome = toSyncOutcome({
		kind: operation.kind,
		code: readErrorCause(error)?.code ?? "UNKNOWN",
	});

	if (outcome === "applied") {
		return null;
	}

	if (outcome === "keepBothChanged" && operation.kind === "update") {
		return keepOfflineCopy({ operation, reason: "changed" });
	}

	if (outcome === "keepBothDeleted" && operation.kind === "update") {
		return keepOfflineCopy({ operation, reason: "deleted" });
	}

	if (outcome === "skipped") {
		return {
			reason: "trashSkipped" as const,
			title: await readEntryTitle({
				queryClient,
				entryId: operation.entryId,
			}),
			copyTitle: null,
		};
	}

	throw error;
};

const sendOperation = async ({
	queryClient,
	operation,
}: {
	queryClient: QueryClient;
	operation: Awaited<ReturnType<typeof readQueuedOperations>>[number];
}) => {
	try {
		return {
			revision: await sendKeepingCategory(operation),
			notice: null,
		};
	} catch (error) {
		return {
			revision: null,
			notice: await resolveRefusal({ queryClient, operation, error }),
		};
	}
};

const sendNext = async ({
	queryClient,
	userId,
}: {
	queryClient: QueryClient;
	userId: string;
}) => {
	const [operation] = await readQueuedOperations(userId);

	if (!operation || !navigator.onLine || !isVaultOpen()) {
		return null;
	}

	const { revision, notice } = await sendOperation({
		queryClient,
		operation,
	});

	await writeOutbox({
		queryClient,
		userId,
		change: (operations) =>
			settleOperation({
				operations,
				operationId: operation.id,
				revision,
			}),
	});

	return { notice };
};

const sendSettings = async ({
	queryClient,
	userId,
}: {
	queryClient: QueryClient;
	userId: string;
}) => {
	const settings = await readQueuedSettings(userId);

	if (!hasSettingsChanges(settings) || !navigator.onLine) {
		return false;
	}

	await updateProfile({ settings });
	await writeQueuedSettings({ queryClient, userId, change: () => ({}) });
	await queryClient.invalidateQueries({
		queryKey: sessionQueryOptions().queryKey,
	});

	return true;
};

const sendQueued = async ({
	queryClient,
	userId,
}: {
	queryClient: QueryClient;
	userId: string;
}) => {
	let syncedCount = 0;
	const notices: NonNullable<
		Awaited<ReturnType<typeof sendOperation>>["notice"]
	>[] = [];

	try {
		for (;;) {
			const step = await withOutboxLock(() =>
				sendNext({ queryClient, userId }),
			);

			if (!step) {
				break;
			}

			syncedCount += 1;

			if (step.notice) {
				notices.push(step.notice);
			}
		}

		if (await withOutboxLock(() => sendSettings({ queryClient, userId }))) {
			syncedCount += 1;
		}
	} catch (error) {
		if (!isOfflineError(error)) {
			throw error;
		}
	} finally {
		if (syncedCount > 0) {
			await queryClient.invalidateQueries({ queryKey: ["vault"] });
		}
	}

	return { syncedCount, notices };
};

const syncOutbox = ({
	queryClient,
	userId,
}: {
	queryClient: QueryClient;
	userId: string;
}) =>
	withLock({
		name: OUTBOX_SYNC_LOCK,
		run: () => sendQueued({ queryClient, userId }),
	});

export { syncOutbox };
