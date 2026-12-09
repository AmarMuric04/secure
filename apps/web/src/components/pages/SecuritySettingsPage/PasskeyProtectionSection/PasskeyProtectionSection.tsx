import { secure } from "business-logic-secure";

import { useIdentityGate } from "@/components/shared/IdentityGate";
import { PreferenceSelect } from "@/components/shared/PreferenceSelect";
import { PreferenceSwitch } from "@/components/shared/PreferenceSwitch";
import { SettingsSection } from "@/components/shared/SettingsSection";
import { useToast } from "@/components/ui";

const GRACE_OPTIONS = [
	{ value: "0", label: "Every time" },
	{ value: "1", label: "1 minute" },
	{ value: "5", label: "5 minutes" },
	{ value: "15", label: "15 minutes" },
	{ value: "60", label: "1 hour" },
];

const PasskeyProtectionSection: React.FC<{
	settings: NonNullable<
		ReturnType<typeof secure.auth.useSession>["data"]
	>["settings"];
}> = ({ settings }) => {
	const { addToast } = useToast();
	const passkeyGate = secure.vault.usePasskeyGate();
	const requestAccess = useIdentityGate();
	const updateProfile = secure.user.useUpdateProfile({
		onError: (error) =>
			addToast({
				type: "error",
				title: "Setting not saved",
				message: error.message,
			}),
	});

	const isOn = settings.requirePasskeyToReveal;

	const handleToggle = async (isChecked: boolean) => {
		if (!isChecked && !(await requestAccess())) {
			return;
		}

		updateProfile.mutate({
			settings: { requirePasskeyToReveal: isChecked },
		});
	};

	return (
		<SettingsSection
			title="Passkey protection"
			description="Stops someone at your unlocked screen from reading your passwords. It can’t stop software already running on this device."
		>
			<PreferenceSwitch
				label="Ask before showing or copying"
				description={
					passkeyGate.hasPasskey || isOn
						? "Every password, 2FA code and hidden field asks for your passkey first. You can also turn this on for single entries when editing them."
						: "Add a passkey under Two-factor authentication first."
				}
				isChecked={isOn}
				isDisabled={!passkeyGate.hasPasskey && !isOn}
				onChange={(isChecked) => void handleToggle(isChecked)}
			/>
			<PreferenceSelect
				label="Ask again after"
				description="How long one confirmation lasts. Locking the vault always resets it."
				value={String(settings.passkeyGraceMinutes)}
				options={GRACE_OPTIONS}
				onChange={(value) =>
					updateProfile.mutate({
						settings: { passkeyGraceMinutes: Number(value) },
					})
				}
			/>
		</SettingsSection>
	);
};

export { PasskeyProtectionSection };
