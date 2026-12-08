import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import { readErrorCause } from "secure-service";

import { signOutEverywhere } from "./purgeSensitiveState";

const createQueryClient = () => {
	const handleError = (error: unknown) => {
		if (readErrorCause(error)?.code === "UNAUTHORIZED") {
			void signOutEverywhere(queryClient);
		}
	};
	const queryClient = new QueryClient({
		queryCache: new QueryCache({ onError: handleError }),
		mutationCache: new MutationCache({ onError: handleError }),
		defaultOptions: {
			queries: { staleTime: 30_000, refetchOnWindowFocus: false },
			mutations: { gcTime: 0 },
		},
	});

	return queryClient;
};

export { createQueryClient };
