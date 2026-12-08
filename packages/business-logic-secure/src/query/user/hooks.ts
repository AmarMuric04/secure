import {
	type QueryClient,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	deleteAccount,
	disableMfa,
	enableMfa,
	type getSession,
	updateProfile,
} from "secure-service";

import { deriveAuthHash } from "../../service/vaultKeys";
import { closeVault } from "../../vaultSession";
import { clearAccountData } from "../auth/clearAccountData";
import { sessionQueryOptions } from "../auth/queryOptions";
import { mfaSetupQueryOptions } from "./queryOptions";

const UPDATE_PROFILE_SCOPE = "updateProfile";

const confirmedUsers = new WeakMap<
	QueryClient,
	NonNullable<Awaited<ReturnType<typeof getSession>>>
>();

const useUpdateProfile = ({
	onError,
}: {
	onError?: (error: Error) => void;
} = {}) => {
	const queryClient = useQueryClient();
	const { queryKey } = sessionQueryOptions();

	const hasOtherPendingUpdate = () =>
		queryClient.isMutating({ mutationKey: [UPDATE_PROFILE_SCOPE] }) > 1;

	return useMutation({
		mutationKey: [UPDATE_PROFILE_SCOPE],
		scope: { id: UPDATE_PROFILE_SCOPE },
		mutationFn: updateProfile,
		onMutate: async (changes) => {
			const user = queryClient.getQueryData(queryKey);

			if (!user) {
				confirmedUsers.delete(queryClient);
			}

			if (user && !hasOtherPendingUpdate()) {
				confirmedUsers.set(queryClient, user);
			}

			await queryClient.cancelQueries({ queryKey });

			queryClient.setQueryData(
				queryKey,
				(current) =>
					current && {
						...current,
						name: changes.name ?? current.name,
						settings: { ...current.settings, ...changes.settings },
					},
			);
		},
		onError: (error) => {
			if (onError) {
				onError(error);
			}

			if (
				!queryClient.getQueryData(queryKey) ||
				hasOtherPendingUpdate()
			) {
				return;
			}

			const confirmedUser = confirmedUsers.get(queryClient);

			if (confirmedUser) {
				queryClient.setQueryData(queryKey, confirmedUser);
			}

			void queryClient.invalidateQueries({ queryKey });
		},
		onSuccess: async ({ user }) => {
			confirmedUsers.set(queryClient, user);

			if (
				!queryClient.getQueryData(queryKey) ||
				hasOtherPendingUpdate()
			) {
				return;
			}

			await queryClient.cancelQueries({ queryKey });
			queryClient.setQueryData(queryKey, (current) => current && user);
		},
	});
};

const useDeleteAccount = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (password: string) =>
			deleteAccount(await deriveAuthHash(password)),
		onSuccess: () => {
			closeVault();

			return clearAccountData(queryClient);
		},
	});
};

const useMfaSetup = ({ enabled }: { enabled: boolean }) =>
	useQuery({ ...mfaSetupQueryOptions(), enabled });

const useEnableMfa = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			secret,
			code,
			password,
		}: {
			secret: string;
			code: string;
			password: string;
		}) =>
			enableMfa({
				secret,
				code,
				authHash: await deriveAuthHash(password),
			}),
		onSuccess: () =>
			queryClient.invalidateQueries({
				queryKey: sessionQueryOptions().queryKey,
			}),
	});
};

const useDisableMfa = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			password,
			code,
		}: {
			password: string;
			code: string;
		}) => disableMfa({ authHash: await deriveAuthHash(password), code }),
		onSuccess: ({ user }) => {
			queryClient.setQueryData(sessionQueryOptions().queryKey, user);
		},
	});
};

export {
	useDeleteAccount,
	useDisableMfa,
	useEnableMfa,
	useMfaSetup,
	useUpdateProfile,
};
