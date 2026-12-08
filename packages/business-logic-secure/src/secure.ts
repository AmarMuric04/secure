import {
	useConfirmRegistration,
	useLogin,
	useLogout,
	useMfaOptions,
	useRegister,
	useSession,
	useVerifyMfa,
} from "./query/auth";
import { useMarkPasswordUsed, useVaultAudit } from "./query/audit";
import { useCheckBreaches } from "./query/breach";
import { useVaultGuards } from "./query/lock";
import { useChangeMasterPassword } from "./query/masterPassword";
import {
	useActiveSessions,
	useRevokeOtherSessions,
	useRevokeSession,
} from "./query/sessions";
import {
	useExportBackup,
	useImportEntries,
	useOpenBackup,
} from "./query/transfer";
import {
	useAddPasskey,
	useDeleteAccount,
	useDisableMfa,
	useEnableMfa,
	useMfaSetup,
	usePasskeys,
	usePreparePasskey,
	useRemovePasskey,
	useUpdateProfile,
} from "./query/user";
import {
	useCreateCategory,
	useCreateMasterPassword,
	useCreatePassword,
	useDeleteCategory,
	useDeletePassword,
	useRecoverEntries,
	useRestorePassword,
	useUnlockVault,
	useUpdateCategory,
	useUpdatePassword,
	useVault,
	useVaultKeys,
	useVaultLock,
} from "./query/vault";

const secure = {
	auth: {
		useSession,
		useLogin,
		useMfaOptions,
		useVerifyMfa,
		useRegister,
		useConfirmRegistration,
		useLogout,
		useActiveSessions,
		useRevokeSession,
		useRevokeOtherSessions,
	},
	vault: {
		useVault,
		useVaultKeys,
		useVaultLock,
		useVaultGuards,
		useCheckBreaches,
		useVaultAudit,
		useMarkPasswordUsed,
		useUnlockVault,
		useCreateMasterPassword,
		useChangeMasterPassword,
		useCreatePassword,
		useUpdatePassword,
		useDeletePassword,
		useRestorePassword,
		useRecoverEntries,
		useCreateCategory,
		useUpdateCategory,
		useDeleteCategory,
		useImportEntries,
		useExportBackup,
		useOpenBackup,
	},
	user: {
		useUpdateProfile,
		useDeleteAccount,
		useMfaSetup,
		useEnableMfa,
		useDisableMfa,
		usePasskeys,
		usePreparePasskey,
		useAddPasskey,
		useRemovePasskey,
	},
};

export { secure };
