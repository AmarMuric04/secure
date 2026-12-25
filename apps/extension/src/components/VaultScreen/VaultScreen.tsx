import {
	searchVaultEntries,
	secure,
	sortVaultEntries,
} from "business-logic-secure";
import {
	PendingState,
	QueryErrorState,
	VaultSearchInput,
} from "components-secure";
import { Lock, LogOut, SearchX } from "lucide-react";
import { useState } from "react";
import { Button, EmptyState } from "ui";

import { ScreenHeader } from "@/components/ScreenHeader";

import { EntryListSkeleton } from "./EntryListSkeleton";
import { EntryRow } from "./EntryRow";

const VaultScreen: React.FC = () => {
	const session = secure.auth.useSession();
	const vault = secure.vault.useVault({ includeDeleted: false });
	const { lock } = secure.vault.useVaultLock();
	const logout = secure.auth.useLogout();

	const [query, setQuery] = useState("");

	const entries = sortVaultEntries({
		entries: searchVaultEntries({
			entries: vault.data?.passwords ?? [],
			query,
		}),
		field: "title",
		order: "asc",
	});
	const settings = session.data?.settings;

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<ScreenHeader>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Lock"
					title="Lock"
					onClick={lock}
				>
					<Lock />
				</Button>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Sign out"
					title="Sign out"
					isLoading={logout.isPending}
					onClick={() => logout.mutate()}
				>
					<LogOut />
				</Button>
			</ScreenHeader>

			<div className="shrink-0 px-3 pt-3 pb-2">
				<VaultSearchInput
					value={query}
					placeholder="Search your vault"
					onChange={setQuery}
				/>
			</div>

			{vault.isError && (
				<QueryErrorState
					title="Couldn't open your vault"
					message={vault.error.message}
					onRetry={() => void vault.refetch()}
				/>
			)}

			{vault.isPending && (
				<PendingState
					label="Loading your vault"
					className="min-h-0 flex-1"
				>
					<EntryListSkeleton />
				</PendingState>
			)}

			{vault.isSuccess && entries.length === 0 && (
				<EmptyState
					icon={<SearchX />}
					title={query ? "No matches" : "Your vault is empty"}
					description={
						query
							? "Try a different search."
							: "Add a password in Tessera and it shows up here."
					}
					className="animate-reveal"
				/>
			)}

			{vault.isSuccess && entries.length > 0 && (
				<ul className="min-h-0 flex-1 animate-reveal overflow-y-auto px-1.5 pb-2">
					{entries.map((entry) => (
						<EntryRow
							key={entry.id}
							entry={entry}
							clearAfterSeconds={
								settings?.clearClipboardSeconds ?? 30
							}
							isPasswordLocked={
								settings?.requirePasskeyToReveal ?? false
							}
						/>
					))}
				</ul>
			)}
		</div>
	);
};

export { VaultScreen };
