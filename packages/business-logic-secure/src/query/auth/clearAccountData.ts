import type { QueryClient } from "@tanstack/react-query";

import { writeSessionHint } from "../../sessionHint";
import { forgetOfflineCopy } from "../offline/savedCopy";
import { mfaOptionsQueryOptions, sessionQueryOptions } from "./queryOptions";

const SIGN_IN_QUERY_ROOTS = new Set<unknown>([
	sessionQueryOptions().queryKey[0],
	mfaOptionsQueryOptions({}).queryKey[0],
]);

const clearAccountData = async (queryClient: QueryClient) => {
	const { queryKey } = sessionQueryOptions();

	await queryClient.cancelQueries({ queryKey });
	queryClient.removeQueries({
		predicate: (query) => !SIGN_IN_QUERY_ROOTS.has(query.queryKey[0]),
	});
	queryClient.setQueryData(queryKey, null);
	writeSessionHint(false);
	await forgetOfflineCopy();
};

export { clearAccountData };
