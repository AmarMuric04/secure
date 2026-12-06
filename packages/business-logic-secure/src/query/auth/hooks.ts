import {
	type QueryClient,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { createSalt, createVaultKey, deriveMasterKeys } from "crypto-service";
import {
	confirmRegistration,
	type getSession,
	getSalt,
	login,
	logout,
	register,
	verifyMfa,
} from "secure-service";

import { openWithMasterKeys } from "../../service/vaultKeys";
import {
	closeVault,
	deferUnlock,
	openVault,
	runDeferredUnlock,
} from "../../vaultSession";
import { sessionQueryOptions } from "./queryOptions";

const clearPreviousAccount = async (queryClient: QueryClient) => {
	const { queryKey } = sessionQueryOptions();

	await queryClient.cancelQueries({ queryKey });
	queryClient.removeQueries({
		predicate: (query) => query.queryKey[0] !== queryKey[0],
	});
	queryClient.setQueryData(queryKey, null);
};

const writeSignedInUser = async ({
	queryClient,
	user,
}: {
	queryClient: QueryClient;
	user: NonNullable<Awaited<ReturnType<typeof getSession>>>;
}) => {
	const { queryKey } = sessionQueryOptions();

	await queryClient.cancelQueries({ queryKey });
	queryClient.setQueryData(queryKey, user);
};

const useSession = () => useQuery(sessionQueryOptions());

const useLogin = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			email,
			password,
		}: {
			email: string;
			password: string;
		}) => {
			closeVault();
			await clearPreviousAccount(queryClient);

			const { salt } = await getSalt(email);
			const masterKeys = await deriveMasterKeys({ password, salt });
			const result = await login({
				email,
				authHash: masterKeys.authHash,
			});

			if (result.status === "mfa") {
				deferUnlock(() => openWithMasterKeys(masterKeys));

				return result;
			}

			openVault(await openWithMasterKeys(masterKeys));

			return result;
		},
		onSuccess: async (result) => {
			if (result.status === "authenticated") {
				await writeSignedInUser({ queryClient, user: result.user });
			}
		},
	});
};

const useVerifyMfa = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (verification: Parameters<typeof verifyMfa>[0]) => {
			await clearPreviousAccount(queryClient);

			const { user } = await verifyMfa(verification);

			await runDeferredUnlock().catch(() => null);

			return user;
		},
		onSuccess: (user) => writeSignedInUser({ queryClient, user }),
	});
};

const useRegister = () =>
	useMutation({
		mutationFn: async ({
			email,
			name,
			password,
		}: {
			email: string;
			name?: string;
			password: string;
		}) => {
			const salt = createSalt();
			const { authHash, wrappingKey } = await deriveMasterKeys({
				password,
				salt,
			});
			const { vaultKey, encryptedVaultKey } =
				await createVaultKey(wrappingKey);
			const { token } = await register({
				email,
				name,
				authHash,
				salt,
				encryptedVaultKey,
			});

			deferUnlock(async () => vaultKey);

			return { token, email };
		},
	});

const useConfirmRegistration = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (confirmation: { token: string; code: string }) => {
			await clearPreviousAccount(queryClient);

			const { user } = await confirmRegistration(confirmation);

			await runDeferredUnlock();

			return user;
		},
		onSuccess: (user) => writeSignedInUser({ queryClient, user }),
	});
};

const useLogout = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: logout,
		onSettled: () => {
			closeVault();
			queryClient.clear();
			queryClient.setQueryData(sessionQueryOptions().queryKey, null);
		},
	});
};

export {
	useConfirmRegistration,
	useLogin,
	useLogout,
	useRegister,
	useSession,
	useVerifyMfa,
};
