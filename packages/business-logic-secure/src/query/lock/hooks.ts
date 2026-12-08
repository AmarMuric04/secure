import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { sessionQueryOptions } from "../auth/queryOptions";
import { endSignedInState, purgeSensitiveState } from "./purgeSensitiveState";
import { listenForVaultEvents } from "./vaultChannel";

const useVaultGuards = () => {
	const queryClient = useQueryClient();
	const { data: user } = useQuery(sessionQueryOptions());

	useEffect(
		() =>
			listenForVaultEvents((event) => {
				if (event === "lock") {
					purgeSensitiveState(queryClient);

					return;
				}

				void endSignedInState(queryClient);
			}),
		[queryClient],
	);

	useEffect(() => {
		if (user === null) {
			purgeSensitiveState(queryClient);
		}
	}, [user, queryClient]);
};

export { useVaultGuards };
