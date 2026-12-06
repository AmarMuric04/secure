import { secure } from "business-logic-secure";

import { PendingState } from "@/components/shared/PendingState";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { SettingsSection } from "@/components/shared/SettingsSection";
import { Button, useToast } from "@/components/ui";

import { SessionRow } from "./SessionRow";
import { SessionRowSkeleton } from "./SessionRowSkeleton";

const TITLE = "Signed-in devices";

const DESCRIPTION =
	"Where your account is signed in. Signing a device out ends its session right away.";

const ActiveSessions: React.FC = () => {
	const sessions = secure.auth.useActiveSessions();
	const revokeSession = secure.auth.useRevokeSession();
	const revokeOtherSessions = secure.auth.useRevokeOtherSessions();
	const { addToast } = useToast();

	const otherCount =
		sessions.data?.filter((session) => !session.isCurrent).length ?? 0;
	const isRevoking = revokeSession.isPending || revokeOtherSessions.isPending;

	const handleError = (error: Error) => {
		addToast({
			type: "error",
			title: "Could not sign out",
			message: error.message,
		});
	};

	const handleRevoke = (id: string) => {
		revokeSession.mutate(id, { onError: handleError });
	};

	const handleRevokeOthers = () => {
		revokeOtherSessions.mutate(undefined, {
			onError: handleError,
			onSuccess: ({ revokedSessions }) =>
				addToast({
					type: "success",
					title: `Signed out ${revokedSessions} other ${revokedSessions === 1 ? "device" : "devices"}`,
				}),
		});
	};

	if (sessions.isError) {
		return (
			<QueryErrorState
				title="Failed to load devices"
				message={sessions.error.message}
				onRetry={() => void sessions.refetch()}
			/>
		);
	}

	if (sessions.isPending) {
		return (
			<SettingsSection title={TITLE} description={DESCRIPTION}>
				<PendingState label="Loading signed-in devices">
					<SessionRowSkeleton />
				</PendingState>
			</SettingsSection>
		);
	}

	return (
		<SettingsSection
			title={TITLE}
			description={DESCRIPTION}
			footer={
				otherCount > 0 && (
					<div className="animate-reveal">
						<Button
							variant="outline"
							size="sm"
							isLoading={revokeOtherSessions.isPending}
							disabled={isRevoking}
							onClick={handleRevokeOthers}
						>
							Sign out all other devices
						</Button>
					</div>
				)
			}
		>
			<div className="animate-reveal divide-y divide-border">
				{sessions.data.map((session) => (
					<SessionRow
						key={session.id}
						session={session}
						isRevoking={
							revokeSession.isPending &&
							revokeSession.variables === session.id
						}
						isDisabled={isRevoking}
						onRevoke={handleRevoke}
					/>
				))}
			</div>
		</SettingsSection>
	);
};

export { ActiveSessions };
