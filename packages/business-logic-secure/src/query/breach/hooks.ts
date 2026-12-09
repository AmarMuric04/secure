import { useMutation, useQueryClient } from "@tanstack/react-query";
import { assertOnline, updateEntryPayloads } from "secure-service";

import { REQUEST_BATCH_LIMITS, toSizedBatches } from "../../service/batches";
import {
	readBreachFlagChanges,
	scanForBreaches,
} from "../../service/breachScan";
import { findSiteBreach } from "../../service/siteBreaches";
import type { decryptVault } from "../../service/vaultEntries";
import { resealEntry } from "../../service/vaultFormat";
import {
	breachCatalogQueryOptions,
	pwnedRangeQueryOptions,
} from "./queryOptions";

const useCheckBreaches = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (
			passwords: Awaited<ReturnType<typeof decryptVault>>["passwords"],
		) => {
			assertOnline();

			const [breachCounts, catalog] = await Promise.all([
				scanForBreaches({
					passwords,
					fetchRange: (prefix) =>
						queryClient.fetchQuery(pwnedRangeQueryOptions(prefix)),
				}),
				queryClient.fetchQuery(breachCatalogQueryOptions()),
			]);

			const changes = await Promise.all(
				readBreachFlagChanges({ passwords, breachCounts }).map(
					resealEntry,
				),
			);
			let unsavedCount = 0;

			for (const batch of toSizedBatches({
				items: changes,
				...REQUEST_BATCH_LIMITS,
			})) {
				const result = await updateEntryPayloads(batch);

				unsavedCount += result.skippedCount;
			}

			if (unsavedCount > 0) {
				throw new Error(
					"Some entries changed while checking. Run the check again to save every result.",
				);
			}

			return {
				checkedCount: Object.keys(breachCounts).length,
				breachedCount: Object.values(breachCounts).filter(
					(count) => count > 0,
				).length,
				siteBreachedCount: passwords.filter((entry) =>
					findSiteBreach({ entry, catalog }),
				).length,
			};
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["vault"] }),
	});
};

export { useCheckBreaches };
