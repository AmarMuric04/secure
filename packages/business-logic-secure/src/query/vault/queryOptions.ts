import { queryOptions } from "@tanstack/react-query";
import {
	getVault,
	getVaultKeys,
	vaultKeysSchema,
	vaultSchema,
} from "secure-service";

import { OFFLINE_COPY_KEYS, toVaultCopyKey } from "../../service/offlineCopy";
import { decryptVault } from "../../service/vaultEntries";
import { sessionQueryOptions } from "../auth/queryOptions";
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
			const { response } = await loadUserCopy({
				key: toVaultCopyKey(includeDeleted),
				userId:
					client.getQueryData(sessionQueryOptions().queryKey)?.id ??
					null,
				schema: vaultSchema,
				fetchLatest: () => getVault({ includeDeleted }),
			});

			return decryptVault(response);
		},
		staleTime: 30_000,
		networkMode: "always",
		refetchOnReconnect: "always",
	});

const vaultKeysQueryOptions = () =>
	queryOptions({
		queryKey: ["vaultKeys"],
		queryFn: async ({ client }) => {
			const { response, isSavedCopy } = await loadUserCopy({
				key: OFFLINE_COPY_KEYS.vaultKeys,
				userId:
					client.getQueryData(sessionQueryOptions().queryKey)?.id ??
					null,
				schema: vaultKeysSchema,
				fetchLatest: getVaultKeys,
			});

			return { ...response, isSavedCopy };
		},
		staleTime: 5 * 60_000,
		networkMode: "always",
	});

export { vaultKeysQueryOptions, vaultQueryOptions };
