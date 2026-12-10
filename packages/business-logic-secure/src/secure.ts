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
import {
	useArrangeHome,
	useCreateFolder,
	useFileSuggestions,
	useMoveEntries,
	useRenameFolder,
} from "./query/home";
import { useConfirmMasterPassword, usePasskeyGate } from "./query/identity";
import { useVaultGuards } from "./query/lock";
import { useChangeMasterPassword } from "./query/masterPassword";
import {
	useIsOffline,
	useOfflineCopy,
	useOutbox,
	useOutboxSync,
	useSetOfflineCopy,
} from "./query/offline";
import {
	useActiveSessions,
	useRevokeOtherSessions,
	useRevokeSession,
} from "./query/sessions";
import { usePasswordStrength } from "./query/strength";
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
	useAddWebsites,
	useCreateCategory,
	useCreateMasterPassword,
	useCreatePassword,
	useDeleteCategory,
	useDeletePassword,
	useDeleteUndecryptable,
	useFormatUpgrade,
	useRecoverEntries,
	useRestorePassword,
	useUnlockVault,
	useUpdateCategory,
	useUpdatePassword,
	usePrivateCategories,
	useVault,
	useVaultKeys,
	useVaultLock,
} from "./query/vault";

const secure = {
	app: {
		useIsOffline,
		useOfflineCopy,
		useSetOfflineCopy,
		useOutbox,
		useOutboxSync,
	},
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
		usePrivateCategories,
		useVaultKeys,
		useVaultLock,
		useVaultGuards,
		useFormatUpgrade,
		useCheckBreaches,
		usePasskeyGate,
		useAddWebsites,
		useMoveEntries,
		useCreateFolder,
		useFileSuggestions,
		useRenameFolder,
		useArrangeHome,
		usePasswordStrength,
		useVaultAudit,
		useMarkPasswordUsed,
		useUnlockVault,
		useCreateMasterPassword,
		useChangeMasterPassword,
		useCreatePassword,
		useUpdatePassword,
		useDeletePassword,
		useDeleteUndecryptable,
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
		useConfirmMasterPassword,
	},
};

export { secure };
