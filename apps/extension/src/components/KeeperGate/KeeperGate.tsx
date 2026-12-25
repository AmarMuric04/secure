import { useQuery } from "@tanstack/react-query";
import { adoptVaultKeyring, secure } from "business-logic-secure";
import { QueryErrorState } from "components-secure";

import { UnlockScreen } from "@/components/UnlockScreen";
import { VaultScreen } from "@/components/VaultScreen";
import { requestKeyring } from "@/lib/keeperChannel";

const restoreKeyring = async () => {
	const keyring = await requestKeyring();

	if (keyring) {
		adoptVaultKeyring(keyring);
	}

	return keyring !== null;
};

const KeeperGate: React.FC = () => {
	const { isUnlocked } = secure.vault.useVaultLock();
	const keeper = useQuery({
		queryKey: ["keeper"],
		queryFn: restoreKeyring,
		staleTime: Infinity,
		gcTime: 0,
		retry: false,
		enabled: !isUnlocked,
	});

	if (isUnlocked) {
		return <VaultScreen />;
	}

	if (keeper.isError) {
		return (
			<QueryErrorState
				title="The extension didn't start"
				message={keeper.error.message}
				onRetry={() => void keeper.refetch()}
			/>
		);
	}

	if (keeper.isPending) {
		return null;
	}

	return <UnlockScreen />;
};

export { KeeperGate };
