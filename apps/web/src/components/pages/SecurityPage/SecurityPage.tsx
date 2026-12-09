import { Link } from "@tanstack/react-router";
import { buildSecurityInbox, secure } from "business-logic-secure";
import { Plus, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { Button, EmptyState } from "@/components/ui";
import { Route } from "@/routes/vault/security";

import { AddWebsitesButton } from "./AddWebsitesButton";
import { BreachCheckButton } from "./BreachCheckButton";
import { HiddenIssuesNotice } from "./HiddenIssuesNotice";
import { SecurityFilters } from "./SecurityFilters";
import { SecurityInboxList } from "./SecurityInboxList";
import { SecurityProgress } from "./SecurityProgress";

const SecurityPage: React.FC = () => {
	const { issue } = Route.useSearch();
	const vault = secure.vault.useVault({ includeDeleted: false });
	const audit = secure.vault.useVaultAudit();

	const passwords = vault.data?.passwords ?? [];
	const isEmpty = vault.isSuccess && passwords.length === 0;
	const isAuditError = vault.isSuccess && audit.isError;
	const inbox =
		vault.isSuccess && audit.data && !isEmpty
			? buildSecurityInbox({
					passwords,
					filter: issue,
					audit: audit.data,
				})
			: null;
	const isPending = !inbox && !isEmpty && !vault.isError && !isAuditError;
	const remainder =
		inbox && inbox.healthyCount < inbox.total
			? `${inbox.total - inbox.healthyCount} left to fix`
			: "nothing to fix right now";

	return (
		<div>
			<PageHeader
				title="Security"
				description={
					inbox && (
						<span className="block animate-reveal">
							{inbox.healthyCount} of {inbox.total} passwords
							healthy, {remainder}
						</span>
					)
				}
				pendingDescription={
					isPending
						? {
								label: "Loading security summary",
								placeholder:
									"18 of 24 passwords healthy, 6 left to fix",
							}
						: undefined
				}
				actions={
					<>
						<AddWebsitesButton passwords={passwords} />
						<BreachCheckButton passwords={passwords} />
					</>
				}
			/>

			{vault.isError && (
				<QueryErrorState
					title="Failed to load security data"
					message={vault.error.message}
					onRetry={() => void vault.refetch()}
				/>
			)}

			{isAuditError && (
				<QueryErrorState
					title="Failed to check your passwords"
					message={audit.error?.message}
					onRetry={() => void audit.refetch()}
				/>
			)}

			{isEmpty && (
				<EmptyState
					className="animate-reveal"
					icon={<ShieldCheck />}
					title="Nothing to check yet"
					description="Add passwords and we will watch them for weak, reused and breached logins."
					action={
						<Button asChild>
							<Link to="/vault/new">
								<Plus />
								Add password
							</Link>
						</Button>
					}
				/>
			)}

			{(isPending || inbox) && (
				<>
					<SecurityProgress
						healthyPercentage={inbox?.healthyPercentage}
						isClear={!!inbox && inbox.healthyCount === inbox.total}
					/>

					<HiddenIssuesNotice />

					<div className="mt-10 grid gap-6 md:grid-cols-[12.5rem_minmax(0,1fr)] md:gap-10">
						<SecurityFilters
							selected={issue}
							issueCount={inbox?.issueCount}
							counts={inbox?.counts}
						/>

						<SecurityInboxList
							issue={issue}
							entries={inbox?.entries}
						/>
					</div>
				</>
			)}
		</div>
	);
};

export { SecurityPage };
