import { MutationCache, QueryClient } from "@tanstack/react-query";

import {
	buildDemoPasskeys,
	buildDemoUser,
	buildDemoVault,
} from "../../service/demoVault";
import { getVaultGeneration } from "../../vaultSession";
import { sessionQueryOptions } from "../auth/queryOptions";
import { passkeysQueryOptions } from "../user/queryOptions";
import { vaultQueryOptions } from "../vault/queryOptions";

const LOCAL_QUERY_PREFIX = ["vault", "audit"];

const isLocalQuery = (queryKey: readonly unknown[]) =>
	LOCAL_QUERY_PREFIX.every((part, index) => queryKey[index] === part);

const createDemoQueryClient = (now: number) => {
	const client = new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: Number.POSITIVE_INFINITY,
				gcTime: Number.POSITIVE_INFINITY,
				retry: false,
			},
		},
		mutationCache: new MutationCache({
			onMutate: () => {
				throw new Error("The demo never saves anything.");
			},
		}),
	});
	const defaultQueryOptions = client.defaultQueryOptions.bind(client);

	client.defaultQueryOptions = (options) => {
		const defaulted = defaultQueryOptions(options);

		return isLocalQuery(defaulted.queryKey)
			? defaulted
			: { ...defaulted, enabled: false };
	};

	client.setQueryData(sessionQueryOptions().queryKey, buildDemoUser(now));
	client.setQueryData(
		passkeysQueryOptions().queryKey,
		buildDemoPasskeys(now),
	);
	client.setQueryData(
		vaultQueryOptions({
			includeDeleted: false,
			generation: getVaultGeneration(),
		}).queryKey,
		buildDemoVault(now),
	);

	return client;
};

export { createDemoQueryClient };
