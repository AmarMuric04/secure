import { QueryClientProvider } from "@tanstack/react-query";
import {
	createDemoQueryClient,
	DEMO_SELECTED_ENTRY_ID,
	secure,
} from "business-logic-secure";
import { useRef, useState } from "react";

import { VaultShell } from "@/components/layout";
import { VaultBrowser } from "@/components/pages/VaultPage";
import { IdentityGateContext } from "@/components/shared/IdentityGate";
import { useIsMobile } from "@/components/ui";

const AUTO_LOCK_MILLISECONDS = 15 * 60_000;
const DEMO_LOCATION = { pathname: "/vault", search: {} };

const denyAccess = () => Promise.resolve(false);

const DemoVault: React.FC = () => {
	const vault = secure.vault.useVault({ includeDeleted: false });
	const isMobile = useIsMobile();

	return (
		<VaultBrowser
			vault={vault}
			categoryId={null}
			isFavoritesOnly={false}
			selectedId={isMobile ? null : DEMO_SELECTED_ENTRY_ID}
			hasKeyboardShortcuts={false}
		/>
	);
};

const VaultPreview: React.FC = () => {
	const [demoClient] = useState(() => createDemoQueryClient(Date.now()));
	const lockAtRef = useRef(Date.now() + AUTO_LOCK_MILLISECONDS);

	return (
		<figure>
			<figcaption className="sr-only">
				The Tessera vault with sample logins: one is weak and reused, and
				the GitHub entry is open with its password and one-time code.
			</figcaption>

			<QueryClientProvider client={demoClient}>
				<IdentityGateContext value={denyAccess}>
					<div
						inert
						className="h-[34rem] overflow-hidden rounded-xl text-left ring-1 ring-border [contain:layout_paint] select-none sm:h-[40rem] [&_[data-slot=sidebar-container]]:h-full [&_[data-slot=sidebar-inset]]:h-full md:[&_[data-slot=sidebar-inset]]:h-[calc(100%-1rem)]"
					>
						<VaultShell
							lockAtRef={lockAtRef}
							location={DEMO_LOCATION}
							isSplitView
							contentKey={DEMO_LOCATION.pathname}
							className="h-full min-h-0"
						>
							<DemoVault />
						</VaultShell>
					</div>
				</IdentityGateContext>
			</QueryClientProvider>
		</figure>
	);
};

export { VaultPreview };
