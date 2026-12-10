const DATABASE_NAME = "sealed-offline";
const STORE_NAME = "responses";

const openDatabase = () =>
	new Promise<IDBDatabase>(($resolve, $reject) => {
		const request = indexedDB.open(DATABASE_NAME, 1);

		request.onupgradeneeded = () => {
			request.result.createObjectStore(STORE_NAME);
		};
		request.onsuccess = () => $resolve(request.result);
		request.onerror = () => $reject(request.error);
	});

const runInStore = async <Result>({
	mode,
	run,
}: {
	mode: IDBTransactionMode;
	run: (store: IDBObjectStore) => IDBRequest<Result>;
}) => {
	const database = await openDatabase();

	try {
		return await new Promise<Result>(($resolve, $reject) => {
			const transaction = database.transaction(STORE_NAME, mode);
			const request = run(transaction.objectStore(STORE_NAME));

			transaction.oncomplete = () => $resolve(request.result);
			transaction.onerror = () => $reject(transaction.error);
			transaction.onabort = () => $reject(transaction.error);
		});
	} finally {
		database.close();
	}
};

const readOfflineRecord = (key: string) =>
	runInStore<unknown>({ mode: "readonly", run: (store) => store.get(key) });

const putOfflineRecord = async ({
	key,
	record,
}: {
	key: string;
	record: unknown;
}) => {
	await runInStore({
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
	await runInStore({ mode: "readwrite", run: (store) => store.delete(key) });
};

const clearOfflineRecords = async () => {
	await runInStore({ mode: "readwrite", run: (store) => store.clear() });
};

export {
	clearOfflineRecords,
	deleteOfflineRecord,
	putOfflineRecord,
	readOfflineRecord,
	writeOfflineRecord,
};
