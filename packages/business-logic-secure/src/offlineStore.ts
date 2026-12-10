const DATABASE_NAME = "sealed-offline";
const DATABASE_VERSION = 2;
const RESPONSES_STORE = "responses";
const OUTBOX_STORE = "outbox";

const openDatabase = () =>
	new Promise<IDBDatabase>(($resolve, $reject) => {
		const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);

		request.onupgradeneeded = ($event) => {
			if ($event.oldVersion < 1) {
				request.result.createObjectStore(RESPONSES_STORE);
			}

			if ($event.oldVersion < 2) {
				request.result.createObjectStore(OUTBOX_STORE);
			}
		};
		request.onsuccess = () => $resolve(request.result);
		request.onerror = () => $reject(request.error);
	});

const runTransaction = async <Result>({
	storeNames,
	mode,
	run,
}: {
	storeNames: string[];
	mode: IDBTransactionMode;
	run: (transaction: IDBTransaction) => () => Result;
}) => {
	const database = await openDatabase();

	try {
		return await new Promise<Result>(($resolve, $reject) => {
			const transaction = database.transaction(storeNames, mode);
			const readResult = run(transaction);

			transaction.oncomplete = () => $resolve(readResult());
			transaction.onerror = () => $reject(transaction.error);
			transaction.onabort = () => $reject(transaction.error);
		});
	} finally {
		database.close();
	}
};

const runInStore = <Result>({
	storeName,
	mode,
	run,
}: {
	storeName: string;
	mode: IDBTransactionMode;
	run: (store: IDBObjectStore) => IDBRequest<Result>;
}) =>
	runTransaction({
		storeNames: [storeName],
		mode,
		run: (transaction) => {
			const request = run(transaction.objectStore(storeName));

			return () => request.result;
		},
	});

const readOfflineRecord = (key: string) =>
	runInStore<unknown>({
		storeName: RESPONSES_STORE,
		mode: "readonly",
		run: (store) => store.get(key),
	});

const putOfflineRecord = async ({
	key,
	record,
}: {
	key: string;
	record: unknown;
}) => {
	await runInStore({
		storeName: RESPONSES_STORE,
		mode: "readwrite",
		run: (store) => store.put(record, key),
	});
};

const writeOfflineRecord = ({
	key,
	userId,
	response,
}: {
	key: string;
	userId: string;
	response: unknown;
}) => putOfflineRecord({ key, record: { userId, response } });

const deleteOfflineRecord = async (key: string) => {
	await runInStore({
		storeName: RESPONSES_STORE,
		mode: "readwrite",
		run: (store) => store.delete(key),
	});
};

const clearOfflineRecords = async () => {
	await runTransaction({
		storeNames: [RESPONSES_STORE, OUTBOX_STORE],
		mode: "readwrite",
		run: (transaction) => {
			transaction.objectStore(RESPONSES_STORE).clear();
			transaction.objectStore(OUTBOX_STORE).clear();

			return () => null;
		},
	});
};

const readOutboxRecord = (userId: string) =>
	runInStore<unknown>({
		storeName: OUTBOX_STORE,
		mode: "readonly",
		run: (store) => store.get(userId),
	});

const updateOutboxRecord = async ({
	userId,
	update,
}: {
	userId: string;
	update: (record: unknown) => unknown;
}) => {
	const database = await openDatabase();

	try {
		return await new Promise<unknown>(($resolve, $reject) => {
			const transaction = database.transaction(OUTBOX_STORE, "readwrite");
			const store = transaction.objectStore(OUTBOX_STORE);
			const request = store.get(userId);
			let written: unknown;
			let failure: unknown = null;

			request.onsuccess = () => {
				try {
					written = update(request.result);
					store.put(written, userId);
				} catch (error) {
					failure = error;
					transaction.abort();
				}
			};
			transaction.oncomplete = () => $resolve(written);
			transaction.onerror = () => $reject(transaction.error);
			transaction.onabort = () => $reject(failure ?? transaction.error);
		});
	} finally {
		database.close();
	}
};

export {
	clearOfflineRecords,
	deleteOfflineRecord,
	putOfflineRecord,
	readOfflineRecord,
	readOutboxRecord,
	updateOutboxRecord,
	writeOfflineRecord,
};
