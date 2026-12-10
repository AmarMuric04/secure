import {
	type QueryClient,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import {
	addPasskey,
	deleteAccount,
	disableMfa,
	enableMfa,
	getPasskeyOptions,
	type getSession,
	removePasskey,
	updateProfile,
} from "secure-service";

import { createPasskey } from "../../service/passkeyCeremony";
import { deriveAuthHash } from "../../service/vaultKeys";
import { sendOrQueueSettings } from "../offline/outbox";
import { signOutEverywhere } from "../lock/purgeSensitiveState";
import { sessionQueryOptions } from "../auth/queryOptions";
import { mfaSetupQueryOptions, passkeysQueryOptions } from "./queryOptions";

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
		mutationFn: (changes: Parameters<typeof updateProfile>[0]) =>
			changes.name === undefined && changes.settings
				? sendOrQueueSettings({
						queryClient,
						changes: changes.settings,
						send: () => updateProfile(changes),
					})
				: updateProfile(changes),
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
		onSuccess: async (result) => {
			if (result === null) {
				return;
			}

			const { user } = result;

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
		onSuccess: () => signOutEverywhere(queryClient),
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
		onSuccess: ({ user }) => {
			queryClient.setQueryData(sessionQueryOptions().queryKey, user);
		},
	});
};

const refreshTwoFactor = (queryClient: QueryClient) =>
	Promise.all([
		queryClient.invalidateQueries({
			queryKey: passkeysQueryOptions().queryKey,
		}),
		queryClient.invalidateQueries({
			queryKey: sessionQueryOptions().queryKey,
		}),
	]);

const usePasskeys = ({ enabled }: { enabled: boolean }) =>
	useQuery({ ...passkeysQueryOptions(), enabled });

const usePreparePasskey = () =>
	useMutation({
		mutationFn: async (password: string) =>
			getPasskeyOptions(await deriveAuthHash(password)),
	});

const useAddPasskey = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			name,
			options,
		}: {
			name: string;
			options: Parameters<typeof createPasskey>[0];
		}) => addPasskey({ name, response: await createPasskey(options) }),
		onSuccess: () => refreshTwoFactor(queryClient),
	});
};

const useRemovePasskey = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async ({
			id,
			password,
		}: {
			id: string;
			password: string;
		}) => removePasskey({ id, authHash: await deriveAuthHash(password) }),
		onSuccess: () => refreshTwoFactor(queryClient),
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
	useAddPasskey,
	useDeleteAccount,
	useDisableMfa,
	useEnableMfa,
	useMfaSetup,
	usePasskeys,
	usePreparePasskey,
	useRemovePasskey,
	useUpdateProfile,
};
