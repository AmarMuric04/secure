import type { QueryClient } from "@tanstack/react-query";

import { vaultKeysQueryOptions } from "./queryOptions";

const fetchLatestVaultKeys = (queryClient: QueryClient) =>
	queryClient.fetchQuery({ ...vaultKeysQueryOptions(), staleTime: 0 });

export { fetchLatestVaultKeys };
