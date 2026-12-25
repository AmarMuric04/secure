import type { QueryClient } from "@tanstack/react-query";
import { writeSessionToken } from "secure-service";

import { closeVault } from "../../vaultSession";
import { clearAccountData } from "../auth/clearAccountData";
import { announceVaultEvent } from "./vaultChannel";

const SENSITIVE_QUERY_ROOTS = new Set<unknown>([
	"vault",
	"pwnedRange",
	"mfaSetup",
]);

const purgeSensitiveState = (queryClient: QueryClient) => {
	closeVault();

	const mutationCache = queryClient.getMutationCache();

	for (const mutation of mutationCache.getAll()) {
		if (mutation.state.status !== "pending") {
			mutationCache.remove(mutation);
		}
	}

	queryClient.removeQueries({
		predicate: (query) => SENSITIVE_QUERY_ROOTS.has(query.queryKey[0]),
	});
};

const lockVault = (queryClient: QueryClient) => {
	purgeSensitiveState(queryClient);
	announceVaultEvent("lock");
};

const endSignedInState = async (queryClient: QueryClient) => {
	purgeSensitiveState(queryClient);
	await clearAccountData(queryClient);
	await writeSessionToken(null);
};

const signOutEverywhere = async (queryClient: QueryClient) => {
	await endSignedInState(queryClient);
	announceVaultEvent("signed-out");
};

export { endSignedInState, lockVault, purgeSensitiveState, signOutEverywhere };
