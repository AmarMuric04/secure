import { secure } from "business-logic-secure";
import { useState } from "react";

import { SettingsPageHeader } from "@/components/shared/SettingsPageHeader";
import {
	SettingsRow,
	SettingsSection,
} from "@/components/shared/SettingsSection";
import { Button } from "@/components/ui";

import { ActiveSessions } from "./ActiveSessions";
import { ChangeMasterPasswordModal } from "./ChangeMasterPasswordModal";
import { PasskeyProtectionSection } from "./PasskeyProtectionSection";
import { TwoFactorSection } from "./TwoFactorSection";

const SecuritySettingsPage: React.FC = () => {
	const { data: user } = secure.auth.useSession();

	const [isChangingPassword, setIsChangingPassword] = useState(false);

	if (!user) {
		return null;
	}

	return (
		<>
			<SettingsPageHeader
				title="Security"
				description="How your account and your vault are protected"
			/>

			<div className="space-y-12">
				<TwoFactorSection
					hasAuthenticatorApp={user.hasAuthenticatorApp}
				/>

				<PasskeyProtectionSection settings={user.settings} />

				<SettingsSection
					title="Encryption"
					description="What keeps your passwords private, even from us"
				>
					<SettingsRow
						label="Master password"
						description={
							user.authProvider === "credentials"
								? "Signs you in and unlocks your vault. It never leaves this device and cannot be reset."
								: "Unlocks your vault. It never leaves this device and cannot be reset."
						}
					>
						<Button
							variant="outline"
							size="sm"
							onClick={() => setIsChangingPassword(true)}
						>
							Change
						</Button>
					</SettingsRow>
					<SettingsRow
						label="Vault encryption"
						description="Every entry is sealed with AES-256-GCM before upload. The key is derived on this device."
					/>
					<SettingsRow
						label="Auto-lock"
						description={`The vault locks after ${user.settings.autoLockMinutes} ${user.settings.autoLockMinutes === 1 ? "minute" : "minutes"} of inactivity. Change it in General.`}
					/>
				</SettingsSection>

				<ActiveSessions />
			</div>

			<ChangeMasterPasswordModal
				isOpen={isChangingPassword}
				isSignInPassword={user.authProvider === "credentials"}
				onClose={() => setIsChangingPassword(false)}
			/>
		</>
	);
};

export { SecuritySettingsPage };
