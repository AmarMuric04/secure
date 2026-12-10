import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { createRecordId } from "crypto-service";
import { type getVault, isOfflineError } from "secure-service";

import { readOfflineCopyEnabled } from "../../offlineCopy";
import { readOutboxRecord, updateOutboxRecord } from "../../offlineStore";
import {
	applyOutbox,
	countOutboxChanges,
	hasSettingsChanges,
	parseOutboxRecord,
	queueOperation,
	readOutboxOperations,
	readOutboxSettings,
} from "../../service/offlineOutbox";
import { sessionQueryOptions } from "../auth/queryOptions";
import { announceOutboxChange } from "./outboxChannel";

const OUTBOX_QUERY_ROOT = "outbox";
const OUTBOX_WRITE_LOCK = "secure:outbox-write";

const readQueuedOperations = async (userId: string) =>
	readOutboxOperations({ record: await readOutboxRecord(userId), userId });

const readQueuedSettings = async (userId: string) =>
	readOutboxSettings({ record: await readOutboxRecord(userId), userId });

const countQueuedOperations = async (userId: string) => {
	const operations = await readQueuedOperations(userId);

	return operations.length;
};

const countQueuedChanges = async (userId: string) =>
	countOutboxChanges(
		parseOutboxRecord({ record: await readOutboxRecord(userId), userId }),
	);

const outboxQueryOptions = (userId: string | null) =>
	queryOptions({
		queryKey: [OUTBOX_QUERY_ROOT, userId],
		queryFn: () => (userId === null ? 0 : countQueuedChanges(userId)),
		networkMode: "always",
		staleTime: Infinity,
	});

const refreshOutbox = (queryClient: QueryClient) =>
	queryClient.invalidateQueries({ queryKey: [OUTBOX_QUERY_ROOT] });

const withLock = <Result>({
	name,
	run,
}: {
	name: string;
	run: () => Promise<Result>;
}) =>
	new Promise<Result>(($resolve, $reject) => {
		navigator.locks
			.request(name, async () => {
				$resolve(await run());
			})
			.catch($reject);
	});

const withOutboxLock = <Result>(run: () => Promise<Result>) =>
	withLock({ name: OUTBOX_WRITE_LOCK, run });

const writeOutboxRecord = async ({
	queryClient,
	userId,
	change,
}: {
	queryClient: QueryClient;
	userId: string;
	change: (
		outbox: ReturnType<typeof parseOutboxRecord>,
	) => ReturnType<typeof parseOutboxRecord>;
}) => {
	await updateOutboxRecord({
		userId,
		update: (record) => ({
			userId,
			...change(parseOutboxRecord({ record, userId })),
		}),
	});
	announceOutboxChange();
	await refreshOutbox(queryClient);
};

const writeOutbox = ({
	queryClient,
	userId,
	change,
}: {
	queryClient: QueryClient;
	userId: string;
	change: (
		operations: ReturnType<typeof readOutboxOperations>,
	) => ReturnType<typeof readOutboxOperations>;
}) =>
	writeOutboxRecord({
		queryClient,
		userId,
		change: (outbox) => ({
			...outbox,
			operations: change(outbox.operations),
		}),
	});

const writeQueuedSettings = ({
	queryClient,
	userId,
	change,
}: {
	queryClient: QueryClient;
	userId: string;
	change: (
		settings: ReturnType<typeof readOutboxSettings>,
	) => ReturnType<typeof readOutboxSettings>;
}) =>
	writeOutboxRecord({
		queryClient,
		userId,
		change: (outbox) => ({ ...outbox, settings: change(outbox.settings) }),
	});

const readQueueUserId = (queryClient: QueryClient) => {
	const userId = queryClient.getQueryData(sessionQueryOptions().queryKey)?.id;

	return userId && readOfflineCopyEnabled() ? userId : null;
};

const withQueuedChanges = async ({
	vault,
	userId,
	includeDeleted,
}: {
	vault: Awaited<ReturnType<typeof getVault>>;
	userId: string | null;
	includeDeleted: boolean;
}) => {
	if (userId === null || !readOfflineCopyEnabled()) {
		return vault;
	}

	return applyOutbox({
		vault,
		operations: await readQueuedOperations(userId),
		includeDeleted,
	});
};

const canSendNow = async (userId: string) =>
	navigator.onLine && (await countQueuedOperations(userId)) === 0;

const queueChange = ({
	queryClient,
	userId,
	toOperation,
}: {
	queryClient: QueryClient;
	userId: string;
	toOperation: (base: {
		id: string;
		userId: string;
		createdAt: string;
	}) => Parameters<typeof queueOperation>[0]["next"];
}) => {
	const next = toOperation({
		id: createRecordId(),
		userId,
		createdAt: new Date().toISOString(),
	});

	return withOutboxLock(() =>
		writeOutbox({
			queryClient,
			userId,
			change: (operations) => queueOperation({ operations, next }),
		}),
	);
};

const sendOrQueue = async ({
	queryClient,
	send,
	toOperation,
}: {
	queryClient: QueryClient;
	send: () => Promise<unknown>;
	toOperation: Parameters<typeof queueChange>[0]["toOperation"];
}) => {
	const userId = readQueueUserId(queryClient);

	if (userId === null) {
		await send();

		return;
	}

	if (await canSendNow(userId)) {
		try {
			await send();

			return;
		} catch (error) {
			if (!isOfflineError(error)) {
				throw error;
			}
		}
	}

	await queueChange({ queryClient, userId, toOperation });
};

const sendOrQueueSettings = async <Sent>({
	queryClient,
	changes,
	send,
}: {
	queryClient: QueryClient;
	changes: ReturnType<typeof readOutboxSettings>;
	send: () => Promise<Sent>;
}) => {
	const userId = readQueueUserId(queryClient);

	if (userId === null) {
		return send();
	}

	const hasQueuedSettings = hasSettingsChanges(
		await readQueuedSettings(userId),
	);

	if (navigator.onLine && !hasQueuedSettings) {
		try {
			return await send();
		} catch (error) {
			if (!isOfflineError(error)) {
				throw error;
			}
		}
	}

	await withOutboxLock(() =>
		writeQueuedSettings({
			queryClient,
			userId,
			change: (settings) => ({ ...settings, ...changes }),
		}),
	);

	return null;
};

export {
	outboxQueryOptions,
	readQueuedOperations,
	readQueuedSettings,
	refreshOutbox,
	sendOrQueue,
	sendOrQueueSettings,
	withLock,
	withOutboxLock,
	withQueuedChanges,
	writeOutbox,
	writeQueuedSettings,
};
