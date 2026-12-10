import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import {
	readIsInstalledApp,
	readIsOffline,
	readNeedsRefresh,
	readOfflineCopyEnabled,
	subscribeToOfflineState,
	writeOfflineCopyEnabled,
} from "../../offlineCopy";
import { clearOfflineRecords } from "../../offlineStore";
import { sessionQueryOptions } from "../auth/queryOptions";
import { usePasskeys } from "../user/hooks";
import { fetchLatestVaultKeys } from "../vault/fetchLatestVaultKeys";
import { lockOfflineKeys, OFFLINE_SETUP_MESSAGE } from "./lockedKeys";
import { refreshOutbox } from "./outbox";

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

export { useIsOffline, useOfflineCopy, useSetOfflineCopy };
