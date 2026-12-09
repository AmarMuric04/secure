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

import { signWithPasskey } from "../../service/passkeyCeremony";
import { assertStrongMasterPassword } from "../../service/passwordStrength";
import { openWithMasterKeys, toFreshKeyring } from "../../service/vaultKeys";
import { writeSessionHint } from "../../sessionHint";
import {
	closeVault,
	deferUnlock,
	openVault,
	runDeferredUnlock,
} from "../../vaultSession";
import { signOutEverywhere } from "../lock/purgeSensitiveState";
import { saveSessionCopy } from "../offline/savedCopy";
import { clearAccountData } from "./clearAccountData";
import { mfaOptionsQueryOptions, sessionQueryOptions } from "./queryOptions";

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
	writeSessionHint(true);
	await saveSessionCopy(user);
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
			await clearAccountData(queryClient);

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

const toMfaRequest = async (
	verification:
		| { method: "totp" | "backup"; code: string; mfaToken?: string }
		| {
				method: "passkey";
				passkeyOptions: Parameters<typeof signWithPasskey>[0];
				mfaToken?: string;
		  },
) => {
	if (verification.method !== "passkey") {
		return verification;
	}

	const { passkeyOptions, mfaToken } = verification;

	return {
		method: "passkey" as const,
		response: await signWithPasskey(passkeyOptions),
		mfaToken,
	};
};

const useMfaOptions = ({ mfaToken }: { mfaToken?: string }) =>
	useQuery(mfaOptionsQueryOptions({ mfaToken }));

const useVerifyMfa = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (
			verification: Parameters<typeof toMfaRequest>[0],
		) => {
			const { user } = await verifyMfa(await toMfaRequest(verification));

			await clearAccountData(queryClient);
			await runDeferredUnlock().catch(() => null);

			return user;
		},
		onSuccess: (user) => writeSignedInUser({ queryClient, user }),
		onError: () =>
			queryClient.invalidateQueries({
				queryKey: [mfaOptionsQueryOptions({}).queryKey[0]],
			}),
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
			await assertStrongMasterPassword(password);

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

			deferUnlock(async () => toFreshKeyring(vaultKey));

			return { token, email };
		},
	});

const useConfirmRegistration = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: async (confirmation: { token: string; code: string }) => {
			await clearAccountData(queryClient);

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
		onSettled: () => signOutEverywhere(queryClient),
	});
};

export {
	useConfirmRegistration,
	useLogin,
	useLogout,
	useRegister,
	useSession,
	useMfaOptions,
	useVerifyMfa,
};
