import {
	useIsMutating,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useSyncExternalStore } from "react";

import {
	readIsInstalledApp,
	readIsOffline,
	readNeedsRefresh,
	readOfflineCopyEnabled,
	subscribeToOfflineState,
	writeOfflineCopyEnabled,
} from "../../offlineCopy";
import { clearOfflineRecords } from "../../offlineStore";
import { useIsVaultUnlocked } from "../../vaultSession";
import { sessionQueryOptions } from "../auth/queryOptions";
import { usePasskeys } from "../user/hooks";
import { fetchLatestVaultKeys } from "../vault/fetchLatestVaultKeys";
import { lockOfflineKeys, OFFLINE_SETUP_MESSAGE } from "./lockedKeys";
import { outboxQueryOptions, refreshOutbox } from "./outbox";
import { listenForOutboxChanges } from "./outboxChannel";
import { syncOutbox } from "./outboxSync";

const OUTBOX_SYNC_KEY = ["outboxSync"];

const SAVED_QUERY_ROOTS = new Set<unknown>(["session", "vaultKeys", "vault"]);

const useIsOffline = () =>
	useSyncExternalStore(subscribeToOfflineState, readIsOffline, () => false);

const useOfflineCopy = () => {
	const isEnabled = useSyncExternalStore(
		subscribeToOfflineState,
		readOfflineCopyEnabled,
		() => false,
	);
	const needsRefresh = useSyncExternalStore(
		subscribeToOfflineState,
		readNeedsRefresh,
		() => false,
	);
	const isInstalledApp = useSyncExternalStore(
		subscribeToOfflineState,
		readIsInstalledApp,
		() => false,
	);

	return { isEnabled, needsRefresh, isInstalledApp };
};

const useSetOfflineCopy = () => {
	const queryClient = useQueryClient();
	const isOffline = useIsOffline();
	const passkeys = usePasskeys({ enabled: !isOffline });

	const turnOn = async () => {
		const userId = queryClient.getQueryData(
			sessionQueryOptions().queryKey,
		)?.id;

		if (isOffline || !userId) {
			throw new Error(OFFLINE_SETUP_MESSAGE);
		}

		if (!passkeys.data?.length) {
			throw new Error("Add a passkey in Security first.");
		}

		await lockOfflineKeys({
			passkeys: passkeys.data,
			userId,
			fetchKeys: () => fetchLatestVaultKeys(queryClient),
		});
		writeOfflineCopyEnabled(true);
		await queryClient.invalidateQueries({
			predicate: (query) => SAVED_QUERY_ROOTS.has(query.queryKey[0]),
		});
	};

	return useMutation({
		mutationFn: async (isEnabled: boolean) => {
			if (isEnabled) {
				await turnOn();

				return;
			}

			writeOfflineCopyEnabled(false);
			await clearOfflineRecords();
			await refreshOutbox(queryClient);
		},
	});
};

const useOutbox = () => {
	const queryClient = useQueryClient();
	const session = useQuery(sessionQueryOptions());
	const outbox = useQuery(outboxQueryOptions(session.data?.id ?? null));
	const syncCount = useIsMutating({ mutationKey: OUTBOX_SYNC_KEY });

	useEffect(
		() => listenForOutboxChanges(() => void refreshOutbox(queryClient)),
		[queryClient],
	);

	return { pendingCount: outbox.data ?? 0, isSyncing: syncCount > 0 };
};

const useOutboxSync = ({
	onSynced,
	onError,
}: {
	onSynced: (summary: Awaited<ReturnType<typeof syncOutbox>>) => void;
	onError: (error: Error) => void;
}) => {
	const queryClient = useQueryClient();
	const session = useQuery(sessionQueryOptions());
	const isUnlocked = useIsVaultUnlocked();
	const isOffline = useIsOffline();
	const { pendingCount } = useOutbox();
	const { mutate } = useMutation({
		mutationKey: OUTBOX_SYNC_KEY,
		mutationFn: (userId: string) => syncOutbox({ queryClient, userId }),
		onSuccess: (summary) => {
			if (summary.syncedCount > 0) {
				onSynced(summary);
			}
		},
		onError,
	});

	const userId = session.data?.id ?? null;

	useEffect(() => {
		if (userId === null || !isUnlocked || isOffline || pendingCount === 0) {
			return;
		}

		mutate(userId);
	}, [userId, isUnlocked, isOffline, pendingCount, mutate]);
};

export {
	useIsOffline,
	useOfflineCopy,
	useOutbox,
	useOutboxSync,
	useSetOfflineCopy,
};
