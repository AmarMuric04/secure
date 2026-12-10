import { queryOptions } from "@tanstack/react-query";
import { getVault, vaultSchema } from "secure-service";

import { toVaultCopyKey } from "../../service/offlineCopy";
import { decryptVault } from "../../service/vaultEntries";
import { sessionQueryOptions } from "../auth/queryOptions";
import { loadVaultKeys } from "../offline/lockedKeys";
import { withQueuedChanges } from "../offline/outbox";
import { loadUserCopy } from "../offline/savedCopy";

const vaultQueryOptions = ({
	includeDeleted,
	generation,
}: {
	includeDeleted: boolean;
	generation: number;
}) =>
	queryOptions({
		queryKey: ["vault", generation, includeDeleted],
		queryFn: async ({ client }) => {
			const userId =
				client.getQueryData(sessionQueryOptions().queryKey)?.id ?? null;
			const { response } = await loadUserCopy({
				key: toVaultCopyKey(includeDeleted),
				userId,
				schema: vaultSchema,
				fetchLatest: () => getVault({ includeDeleted }),
			});

			return decryptVault(
				await withQueuedChanges({
					vault: response,
					userId,
					includeDeleted,
				}),
			);
		},
		staleTime: 30_000,
		networkMode: "always",
		refetchOnReconnect: "always",
	});

const vaultKeysQueryOptions = () =>
	queryOptions({
		queryKey: ["vaultKeys"],
		queryFn: ({ client }) =>
			loadVaultKeys(
				client.getQueryData(sessionQueryOptions().queryKey)?.id ?? null,
			),
		staleTime: 5 * 60_000,
		networkMode: "always",
	});

export { vaultKeysQueryOptions, vaultQueryOptions };
