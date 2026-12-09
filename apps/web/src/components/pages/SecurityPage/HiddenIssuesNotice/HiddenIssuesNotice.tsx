import { countHiddenIssues, secure } from "business-logic-secure";
import { Lock } from "lucide-react";

import { UnlockPrivateButton } from "@/components/shared/UnlockPrivateButton";

const HiddenIssuesNotice: React.FC = () => {
	const privateCategories = secure.vault.usePrivateCategories();
	const vault = secure.vault.useVault({
		includeDeleted: false,
		includePrivate: true,
	});
	const audit = secure.vault.useVaultAudit();

	const count =
		vault.data && audit.data && !privateCategories.isOpen
			? countHiddenIssues({ vault: vault.data, audit: audit.data })
			: 0;

	if (count === 0) {
		return null;
	}

	return (
		<div className="mt-6 flex animate-reveal items-center gap-3 rounded-xl border border-border px-4 py-3 text-sm">
			<Lock aria-hidden className="size-4 shrink-0 text-subtle" />
			<p className="flex-1 text-muted-foreground">
				{count} {count === 1 ? "issue" : "issues"} in private categories
			</p>
			<UnlockPrivateButton variant="outline" size="sm" />
		</div>
	);
};

export { HiddenIssuesNotice };
