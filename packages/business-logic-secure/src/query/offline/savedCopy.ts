import type { z } from "zod";
import { getSession, userSchema } from "secure-service";

import { markSavedCopyInUse, readOfflineCopyEnabled } from "../../offlineCopy";
import {
	clearOfflineRecords,
	readOfflineRecord,
	writeOfflineRecord,
} from "../../offlineStore";
import {
	loadWithOfflineCopy,
	OFFLINE_COPY_KEYS,
	readSavedResponse,
} from "../../service/offlineCopy";

const readSavedUser = async () =>
	readSavedResponse({
		record: await readOfflineRecord(OFFLINE_COPY_KEYS.session),
		userId: null,
		schema: userSchema,
	});

const saveSessionCopy = async (
	user: NonNullable<Awaited<ReturnType<typeof getSession>>>,
) => {
	if (!readOfflineCopyEnabled()) {
		return;
	}

	const savedUser = await readSavedUser();

	if (savedUser && savedUser.id !== user.id) {
		await clearOfflineRecords();
	}

	await writeOfflineRecord({
		key: OFFLINE_COPY_KEYS.session,
		userId: user.id,
		response: user,
	});
};

const saveSession = async (user: Awaited<ReturnType<typeof getSession>>) => {
	if (user === null) {
		await clearOfflineRecords();

		return;
	}

	await saveSessionCopy(user);
};

const loadSession = async () => {
	const { response, isSavedCopy } = await loadWithOfflineCopy({
		fetchLatest: getSession,
		readSaved: readSavedUser,
		save: saveSession,
	});

	markSavedCopyInUse(isSavedCopy);

	return response;
};

const loadUserCopy = async <Response>({
	key,
	userId,
	schema,
	fetchLatest,
}: {
	key: string;
	userId: string | null;
	schema: z.ZodType<Response>;
	fetchLatest: () => Promise<Response>;
}) => {
	const result = await loadWithOfflineCopy({
		fetchLatest,
		readSaved: async () =>
			userId === null
				? null
				: readSavedResponse({
						record: await readOfflineRecord(key),
						userId,
						schema,
					}),
		save: async (response) => {
			if (userId === null || !readOfflineCopyEnabled()) {
				return;
			}

			await writeOfflineRecord({ key, userId, response });
		},
	});

	markSavedCopyInUse(result.isSavedCopy);

	return result;
};

const forgetOfflineCopy = async () => {
	markSavedCopyInUse(false);
	await clearOfflineRecords();
};

export { forgetOfflineCopy, loadSession, loadUserCopy, saveSessionCopy };
