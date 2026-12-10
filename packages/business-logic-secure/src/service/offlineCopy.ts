import { isOfflineError } from "secure-service";
import { z } from "zod";

const OFFLINE_COPY_KEYS = {
	session: "session",
	vaultKeys: "vaultKeys",
	activeVault: "vault:active",
	fullVault: "vault:all",
};

const storedRecordSchema = z.object({
	userId: z.string(),
	response: z.unknown(),
});

const toVaultCopyKey = (includeDeleted: boolean) =>
	includeDeleted
		? OFFLINE_COPY_KEYS.fullVault
		: OFFLINE_COPY_KEYS.activeVault;

const resolveOfflineCopyEnabled = (storedValue: string | null) =>
	storedValue === "on";

const mayHoldOfflineCopy = ({
	storedValue,
	isInstalledApp,
}: {
	storedValue: string | null;
	isInstalledApp: boolean;
}) =>
	resolveOfflineCopyEnabled(storedValue) ||
	(storedValue === null && isInstalledApp);

const readSavedResponse = <Schema extends z.ZodType>({
	record,
	userId,
	schema,
}: {
	record: unknown;
	userId: string | null;
	schema: Schema;
}) => {
	const stored = storedRecordSchema.safeParse(record);

	if (!stored.success || (userId !== null && stored.data.userId !== userId)) {
		return null;
	}

	const response = schema.safeParse(stored.data.response);

	return response.success ? response.data : null;
};

const fetchUnlessOffline = async <Response>(
	fetchLatest: () => Promise<Response>,
) => {
	try {
		return { isOffline: false as const, response: await fetchLatest() };
	} catch (error) {
		if (!isOfflineError(error)) {
			throw error;
		}

		return { isOffline: true as const, error };
	}
};

const loadWithOfflineCopy = async <Response>({
	fetchLatest,
	readSaved,
	save,
}: {
	fetchLatest: () => Promise<Response>;
	readSaved: () => Promise<Response | null>;
	save: (response: Response) => Promise<void>;
}) => {
	const latest = await fetchUnlessOffline(fetchLatest);

	if (!latest.isOffline) {
		await save(latest.response);

		return { response: latest.response, isSavedCopy: false };
	}

	const saved = await readSaved();

	if (saved === null) {
		throw latest.error;
	}

	return { response: saved, isSavedCopy: true };
};

export {
	fetchUnlessOffline,
	loadWithOfflineCopy,
	mayHoldOfflineCopy,
	OFFLINE_COPY_KEYS,
	readSavedResponse,
	resolveOfflineCopyEnabled,
	toVaultCopyKey,
};
