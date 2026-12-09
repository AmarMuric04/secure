import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { updateEntryPayloads } from "secure-service";

import { readIsOffline } from "../../offlineCopy";
import { DEFAULT_PASSWORD_MAX_AGE_DAYS } from "../../service/passwordAge";
import { auditVault } from "../../service/securityAudit";
import type { decryptVault } from "../../service/vaultEntries";
import { resealEntry } from "../../service/vaultFormat";
import { useSession } from "../auth/hooks";
import { breachCatalogQueryOptions } from "../breach/queryOptions";
import { useVault } from "../vault/hooks";

const useVaultAudit = () => {
	const vault = useVault({ includeDeleted: false, includePrivate: true });
	const { data: user } = useSession();
	const catalog = useQuery({
		...breachCatalogQueryOptions(),
		enabled: false,
	});

	const maxAgeDays =
		user?.settings.passwordMaxAgeDays ?? DEFAULT_PASSWORD_MAX_AGE_DAYS;

	return useQuery({
		queryKey: [
			"vault",
			"audit",
			vault.dataUpdatedAt,
			catalog.dataUpdatedAt,
			maxAgeDays,
		],
		queryFn: () =>
			auditVault({
				passwords: vault.data?.passwords ?? [],
				maxAgeDays,
				now: Date.now(),
				breachCatalog: catalog.data ?? null,
			}),
		enabled: !!vault.data,
		staleTime: Infinity,
		placeholderData: keepPreviousData,
	});
};

const useMarkPasswordUsed = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (
			entry: Awaited<
				ReturnType<typeof decryptVault>
			>["passwords"][number],
		) => {
			const usedAt = new Date().toISOString();

			if (readIsOffline()) {
				return {
					id: entry.id,
					revision: entry.revision,
					usedAt,
					isSaved: false,
				};
			}

			const { updatedCount } = await updateEntryPayloads([
				await resealEntry({ ...entry, lastUsedAt: usedAt }),
			]);

			return {
				id: entry.id,
				revision: entry.revision + 1,
				usedAt,
				isSaved: updatedCount > 0,
			};
		},
		onSuccess: ({ id, revision, usedAt, isSaved }) => {
			if (!isSaved) {
				return;
			}

			queryClient.setQueriesData<
				Awaited<ReturnType<typeof decryptVault>>
			>({ queryKey: ["vault"] }, (data) =>
				data && "passwords" in data
					? {
							...data,
							passwords: data.passwords.map((entry) =>
								entry.id === id
									? { ...entry, revision, lastUsedAt: usedAt }
									: entry,
							),
						}
					: data,
			);
		},
	});
};

export { useMarkPasswordUsed, useVaultAudit };
