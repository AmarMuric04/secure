import type { QueryClient } from "@tanstack/react-query";

import { openLockedKeys } from "../offline/lockedKeys";
import { vaultKeysQueryOptions } from "./queryOptions";

const fetchLatestVaultKeys = (queryClient: QueryClient) =>
	queryClient.fetchQuery({ ...vaultKeysQueryOptions(), staleTime: 0 });

const readCachedSavedKeys = (queryClient: QueryClient) => {
	const cached = queryClient.getQueryData(vaultKeysQueryOptions().queryKey);

	return cached?.isSavedCopy && !navigator.onLine ? cached : null;
};

const fetchUnlockableVaultKeys = async (queryClient: QueryClient) => {
	const keys =
		readCachedSavedKeys(queryClient) ??
		(await fetchLatestVaultKeys(queryClient));

	if (!keys.isSavedCopy) {
		return keys;
	}

	return {
		...(await openLockedKeys(keys.lockedKeys)),
		isSavedCopy: true,
	};
};

export { fetchLatestVaultKeys, fetchUnlockableVaultKeys };
