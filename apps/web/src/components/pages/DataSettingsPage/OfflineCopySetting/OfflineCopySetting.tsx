import { Link } from "@tanstack/react-router";
import { secure } from "business-logic-secure";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

import { PreferenceSwitch } from "@/components/shared/PreferenceSwitch";
import { SettingsRow } from "@/components/shared/SettingsSection";
import { UnsyncedChangesDialog } from "@/components/shared/UnsyncedChangesDialog";
import { Button, useToast } from "@/components/ui";

const LINK_CLASS =
	"font-medium underline decoration-foreground/30 underline-offset-4 transition-colors hover:decoration-foreground";

const toOfflineCopyNote = ({
	hasPasskey,
	isInstalledApp,
	isEnabled,
}: {
	hasPasskey: boolean | null;
	isInstalledApp: boolean;
	isEnabled: boolean;
}) => {
	if (isEnabled || hasPasskey === null) {
		return null;
	}

	if (!hasPasskey) {
		return (
			<>
				Add a passkey in{" "}
				<Link to="/vault/settings/security" className={LINK_CLASS}>
					Security
				</Link>{" "}
				first.
			</>
		);
	}

	return isInstalledApp
		? "Turn this on to open Sealed here without a connection."
		: null;
};

const OfflineCopySetting: React.FC = () => {
	const isOffline = secure.app.useIsOffline();
	const offlineCopy = secure.app.useOfflineCopy();
	const setOfflineCopy = secure.app.useSetOfflineCopy();
	const passkeys = secure.user.usePasskeys({ enabled: !isOffline });
	const { pendingCount } = secure.app.useOutbox();
	const { addToast } = useToast();

	const [isConfirmingOff, setIsConfirmingOff] = useState(false);

	const hasPasskey = passkeys.data ? passkeys.data.length > 0 : null;
	const canTurnOn = !isOffline && !!hasPasskey;

	const updateOfflineCopy = (isEnabled: boolean) => {
		setOfflineCopy.mutate(isEnabled, {
			onSuccess: () => setIsConfirmingOff(false),
			onError: (error) =>
				addToast({
					type: "error",
					title: "Could not update the offline copy",
					message: error.message,
				}),
		});
	};

	const handleChange = (isEnabled: boolean) => {
		if (!isEnabled && pendingCount > 0) {
			setIsConfirmingOff(true);

			return;
		}

		updateOfflineCopy(isEnabled);
	};

	return (
		<>
			<PreferenceSwitch
				label="Keep an offline copy on this device"
				description="Unlock and read your vault without a connection. Offline, it opens only with your passkey and your master password, so a copy of this device's files is useless on its own."
				note={toOfflineCopyNote({
					hasPasskey,
					isInstalledApp: offlineCopy.isInstalledApp,
					isEnabled: offlineCopy.isEnabled,
				})}
				isChecked={offlineCopy.isEnabled}
				isDisabled={
					setOfflineCopy.isPending ||
					(!offlineCopy.isEnabled && !canTurnOn)
				}
				onChange={handleChange}
			/>

			{offlineCopy.needsRefresh && (
				<SettingsRow
					label="Offline unlock needs a refresh"
					description="Your master password or keys changed since the copy was made. Confirm with your passkey to update it."
				>
					<Button
						variant="outline"
						size="sm"
						isLoading={setOfflineCopy.isPending}
						disabled={!canTurnOn}
						onClick={() => handleChange(true)}
					>
						<RefreshCw />
						Refresh
					</Button>
				</SettingsRow>
			)}

			{isConfirmingOff && (
				<UnsyncedChangesDialog
					pendingCount={pendingCount}
					confirmText="Turn off"
					isLoading={setOfflineCopy.isPending}
					onClose={() => setIsConfirmingOff(false)}
					onConfirm={() => updateOfflineCopy(false)}
				/>
			)}
		</>
	);
};

export { OfflineCopySetting };
