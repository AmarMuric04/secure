import { secure } from "business-logic-secure";

import { Route } from "@/routes/vault/index";

import { LayoutToggle } from "./LayoutToggle";
import { VaultBrowser } from "./VaultBrowser";
import { VaultHome } from "./VaultHome";

const VaultPage: React.FC = () => {
	const { category, filter, entry } = Route.useSearch();
	const { data: user } = secure.auth.useSession();
	const vault = secure.vault.useVault({ includeDeleted: false });

	if (user?.settings.vaultLayout === "home") {
		return (
			<VaultHome
				vault={vault}
				categoryId={category ?? null}
				isFavoritesOnly={filter === "favorites"}
				selectedId={entry ?? null}
			/>
		);
	}

	return (
		<VaultBrowser
			vault={vault}
			categoryId={category ?? null}
			isFavoritesOnly={filter === "favorites"}
			selectedId={entry ?? null}
			hasKeyboardShortcuts
			layoutToggle={<LayoutToggle layout="list" />}
		/>
	);
};

export { VaultPage };
