import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { readErrorCause } from "secure-service";

import { lockVault, signOutEverywhere } from "./purgeSensitiveState";

const createQueryClient = () => {
	const handleError = (error: unknown) => {
		const code = readErrorCause(error)?.code;

		if (code === "UNAUTHORIZED") {
			void signOutEverywhere(queryClient);
		}

		if (code === "KEY_CHANGED") {
			lockVault(queryClient);
		}
	};
	const queryClient = new QueryClient({
		queryCache: new QueryCache({ onError: handleError }),
		mutationCache: new MutationCache({ onError: handleError }),
		defaultOptions: {
			queries: { staleTime: 30_000, refetchOnWindowFocus: false },
			mutations: { gcTime: 0, networkMode: "always" },
		},
	});

	return queryClient;
};

export { createQueryClient };
