import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

import {
	readIsOffline,
	readOfflineCopyEnabled,
	subscribeToOfflineState,
	writeOfflineCopyEnabled,
} from "../../offlineCopy";
import { clearOfflineRecords } from "../../offlineStore";
import { fetchLatestVaultKeys } from "../vault/fetchLatestVaultKeys";

const SAVED_QUERY_ROOTS = new Set<unknown>(["session", "vaultKeys", "vault"]);

const useIsOffline = () =>
	useSyncExternalStore(subscribeToOfflineState, readIsOffline, () => false);

const useOfflineCopy = () =>
	useSyncExternalStore(
		subscribeToOfflineState,
		readOfflineCopyEnabled,
		() => false,
	);

const useSetOfflineCopy = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (isEnabled: boolean) => {
			writeOfflineCopyEnabled(isEnabled);

			if (!isEnabled) {
				await clearOfflineRecords();

				return;
			}

			await Promise.all([
				queryClient.invalidateQueries({
					predicate: (query) =>
						SAVED_QUERY_ROOTS.has(query.queryKey[0]),
				}),
				fetchLatestVaultKeys(queryClient),
			]);
		},
	});
};

export { useIsOffline, useOfflineCopy, useSetOfflineCopy };
