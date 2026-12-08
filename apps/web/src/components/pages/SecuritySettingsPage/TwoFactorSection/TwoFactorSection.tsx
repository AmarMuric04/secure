import { secure } from "business-logic-secure";
import { ShieldAlert } from "lucide-react";
import { useState } from "react";

import { PendingState } from "@/components/shared/PendingState";
import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { SettingsSection } from "@/components/shared/SettingsSection";

import { AddPasskeyModal } from "./AddPasskeyModal";
import { BackupCodesModal } from "./BackupCodesModal";
import { DisableMfaModal } from "./DisableMfaModal";
import { MfaSetupModal } from "./MfaSetupModal";
import { MfaStatus } from "./MfaStatus";
import { PasskeyRow } from "./PasskeyRow";
import { PasskeyRowSkeleton } from "./PasskeyRowSkeleton";
import { PasskeysSummary } from "./PasskeysSummary";
import { RemovePasskeyModal } from "./RemovePasskeyModal";

const TITLE = "Two-factor authentication";

const DESCRIPTION =
	"Passkeys use your device's lock (Face ID, Touch ID, Windows Hello) and can't be phished. Codes from an app can be typed into a fake site.";

const PasskeyNudge: React.FC = () => {
	return (
		<div className="py-4">
			<div className="flex items-start gap-3 rounded-lg bg-warning-soft p-3.5 text-sm">
				<ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
				<p className="text-foreground">
					Add a passkey. It can’t be phished the way app codes can,
					and your app keeps working.
				</p>
			</div>
		</div>
	);
};

const TwoFactorSection: React.FC<{ hasAuthenticatorApp: boolean }> = ({
	hasAuthenticatorApp,
}) => {
	const passkeys = secure.user.usePasskeys({ enabled: true });

	const [openModal, setOpenModal] = useState<
		"addPasskey" | "setupApp" | "disableApp" | null
	>(null);
	const [passkeyToRemove, setPasskeyToRemove] = useState<{
		id: string;
		name: string;
	} | null>(null);
	const [backupCodes, setBackupCodes] = useState<string[] | null>(null);

	const passkeyCount = passkeys.data?.length ?? 0;

	const isLastFactor = passkeyCount === 1 && !hasAuthenticatorApp;

	const handleFactorAdded = (codes: string[]) => {
		setOpenModal(null);
		setBackupCodes(codes.length > 0 ? codes : null);
	};

	if (passkeys.isError) {
		return (
			<QueryErrorState
				title="Failed to load two-factor settings"
				message={passkeys.error.message}
				onRetry={() => void passkeys.refetch()}
			/>
		);
	}

	return (
		<>
			<SettingsSection title={TITLE} description={DESCRIPTION}>
				{hasAuthenticatorApp &&
					passkeys.isSuccess &&
					passkeyCount === 0 && <PasskeyNudge />}

				<PasskeysSummary
					hasPasskeys={passkeyCount > 0}
					onAdd={() => setOpenModal("addPasskey")}
				/>

				{passkeys.isPending && (
					<PendingState label="Loading passkeys">
						<PasskeyRowSkeleton />
					</PendingState>
				)}

				{passkeyCount > 0 && (
					<div className="animate-reveal divide-y divide-border">
						{passkeys.data?.map((passkey) => (
							<PasskeyRow
								key={passkey.id}
								passkey={passkey}
								onRemove={setPasskeyToRemove}
							/>
						))}
					</div>
				)}

				<MfaStatus
					isEnabled={hasAuthenticatorApp}
					onEnable={() => setOpenModal("setupApp")}
					onDisable={() => setOpenModal("disableApp")}
				/>
			</SettingsSection>

			<AddPasskeyModal
				isOpen={openModal === "addPasskey"}
				onClose={() => setOpenModal(null)}
				onAdded={handleFactorAdded}
			/>

			<RemovePasskeyModal
				passkey={passkeyToRemove}
				removal={isLastFactor ? "lastFactor" : "other"}
				onClose={() => setPasskeyToRemove(null)}
			/>

			<MfaSetupModal
				isOpen={openModal === "setupApp"}
				onClose={() => setOpenModal(null)}
				onEnabled={handleFactorAdded}
			/>

			<DisableMfaModal
				isOpen={openModal === "disableApp"}
				hasPasskey={passkeyCount > 0}
				onClose={() => setOpenModal(null)}
			/>

			<BackupCodesModal
				backupCodes={backupCodes}
				onClose={() => setBackupCodes(null)}
			/>
		</>
	);
};

export { TwoFactorSection };
