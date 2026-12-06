import type { QueryClient } from "@tanstack/react-query";

import { sessionQueryOptions } from "./queryOptions";

const clearAccountData = async (queryClient: QueryClient) => {
	const { queryKey } = sessionQueryOptions();

	await queryClient.cancelQueries({ queryKey });
	queryClient.removeQueries({
		predicate: (query) => query.queryKey[0] !== queryKey[0],
	});
	queryClient.setQueryData(queryKey, null);
};

export { clearAccountData };
