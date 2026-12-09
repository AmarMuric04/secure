import { useMutation, useQueryClient } from "@tanstack/react-query";

import { assertStrongMasterPassword } from "../../service/passwordStrength";
import { replaceMasterPassword } from "../../service/vaultKeys";
import { openVault } from "../../vaultSession";
import { announceVaultEvent } from "../lock/vaultChannel";
import { sessionsQueryOptions } from "../sessions/queryOptions";
import { vaultKeysQueryOptions } from "../vault/queryOptions";

const useChangeMasterPassword = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (change: {
			currentPassword: string;
			nextPassword: string;
		}) => {
			await assertStrongMasterPassword(change.nextPassword);

			const { keyring, revokedSessions } =
				await replaceMasterPassword(change);

			openVault(keyring);
			announceVaultEvent("lock");

			return { revokedSessions };
		},
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({
					queryKey: vaultKeysQueryOptions().queryKey,
				}),
				queryClient.invalidateQueries({
					queryKey: sessionsQueryOptions().queryKey,
				}),
			]),
	});
};

export { useChangeMasterPassword };
