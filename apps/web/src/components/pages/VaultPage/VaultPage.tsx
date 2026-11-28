import { secure } from "business-logic-secure";

import { Route } from "@/routes/vault/index";

import { VaultBrowser } from "./VaultBrowser";

const VaultPage: React.FC = () => {
	const { category, filter, entry } = Route.useSearch();
	const vault = secure.vault.useVault({ includeDeleted: false });

	return (
		<VaultBrowser
			vault={vault}
			categoryId={category ?? null}
			isFavoritesOnly={filter === "favorites"}
			selectedId={entry ?? null}
			hasKeyboardShortcuts
		/>
	);
};

export { VaultPage };
