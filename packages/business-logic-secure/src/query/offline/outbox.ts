import { type QueryClient, queryOptions } from "@tanstack/react-query";
import { createRecordId } from "crypto-service";
import { type getVault, isOfflineError } from "secure-service";

import { readOfflineCopyEnabled } from "../../offlineCopy";
import { readOutboxRecord, updateOutboxRecord } from "../../offlineStore";
import {
	applyOutbox,
	queueOperation,
	readOutboxOperations,
} from "../../service/offlineOutbox";
import { sessionQueryOptions } from "../auth/queryOptions";
import { announceOutboxChange } from "./outboxChannel";

const OUTBOX_QUERY_ROOT = "outbox";
const OUTBOX_WRITE_LOCK = "secure:outbox-write";

const readQueuedOperations = async (userId: string) =>
	readOutboxOperations({ record: await readOutboxRecord(userId), userId });

const countQueuedOperations = async (userId: string) => {
	const operations = await readQueuedOperations(userId);

	return operations.length;
};

const outboxQueryOptions = (userId: string | null) =>
	queryOptions({
		queryKey: [OUTBOX_QUERY_ROOT, userId],
		queryFn: () => (userId === null ? 0 : countQueuedOperations(userId)),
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

const writeOutbox = async ({
	queryClient,
	userId,
	change,
}: {
	queryClient: QueryClient;
	userId: string;
	change: (
		operations: ReturnType<typeof readOutboxOperations>,
	) => ReturnType<typeof readOutboxOperations>;
}) => {
	await updateOutboxRecord({
		userId,
		update: (record) => ({
			userId,
			operations: change(readOutboxOperations({ record, userId })),
		}),
	});
	announceOutboxChange();
	await refreshOutbox(queryClient);
};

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

export {
	outboxQueryOptions,
	readQueuedOperations,
	refreshOutbox,
	sendOrQueue,
	withLock,
	withOutboxLock,
	withQueuedChanges,
	writeOutbox,
};
