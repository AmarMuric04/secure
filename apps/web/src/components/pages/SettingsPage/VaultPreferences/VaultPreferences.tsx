import {
	formatMaxAgeOption,
	PASSWORD_MAX_AGE_OPTIONS,
	secure,
} from "business-logic-secure";

import { PreferenceSelect } from "@/components/shared/PreferenceSelect";
import { PreferenceSwitch } from "@/components/shared/PreferenceSwitch";
import { SettingsSection } from "@/components/shared/SettingsSection";
import { useToast } from "@/components/ui";

const AUTO_LOCK_OPTIONS = [
	{ value: "1", label: "1 minute" },
	{ value: "5", label: "5 minutes" },
	{ value: "15", label: "15 minutes" },
	{ value: "30", label: "30 minutes" },
	{ value: "60", label: "1 hour" },
];

const CLEAR_CLIPBOARD_OPTIONS = [
	{ value: "30", label: "30 seconds" },
	{ value: "60", label: "60 seconds" },
	{ value: "90", label: "90 seconds" },
	{ value: "120", label: "2 minutes" },
];

const MAX_AGE_OPTIONS = PASSWORD_MAX_AGE_OPTIONS.map((days) => ({
	value: String(days),
	label: formatMaxAgeOption(days),
}));

const LAYOUT_OPTIONS = [
	{ value: "list", label: "List" },
	{ value: "home", label: "Home screen" },
] as const;

const SORT_OPTIONS = [
	{ value: "name", label: "Name" },
	{ value: "updated", label: "Last updated" },
	{ value: "created", label: "Date created" },
] as const;

const VaultPreferences: React.FC<{
	settings: NonNullable<
		ReturnType<typeof secure.auth.useSession>["data"]
	>["settings"];
}> = ({ settings }) => {
	const { addToast } = useToast();
	const updateProfile = secure.user.useUpdateProfile({
		onError: (error) =>
			addToast({
				type: "error",
				title: "Preferences not saved",
				message: error.message,
			}),
	});

	const handleSave = (changes: Partial<typeof settings>) => {
		updateProfile.mutate({ settings: changes });
	};

	const handleLayoutChange = (value: string) => {
		const option = LAYOUT_OPTIONS.find((layout) => layout.value === value);

		if (option) {
			handleSave({ vaultLayout: option.value });
		}
	};

	const handleSortChange = (value: string) => {
		const option = SORT_OPTIONS.find((sort) => sort.value === value);

		if (option) {
			handleSave({ defaultSort: option.value });
		}
	};

	return (
		<div className="space-y-12">
			<SettingsSection
				title="Protection"
				description="How long secrets stay exposed"
			>
				<PreferenceSelect
					label="Auto-lock"
					description="Lock the vault after this much inactivity"
					value={String(settings.autoLockMinutes)}
					options={AUTO_LOCK_OPTIONS}
					onChange={(value) =>
						handleSave({ autoLockMinutes: Number(value) })
					}
				/>
				<PreferenceSelect
					label="Clear clipboard"
					description="Wipe copied secrets after this long"
					value={String(settings.clearClipboardSeconds)}
					options={CLEAR_CLIPBOARD_OPTIONS}
					onChange={(value) =>
						handleSave({ clearClipboardSeconds: Number(value) })
					}
				/>
				<PreferenceSelect
					label="Password reminders"
					description="Flag passwords that have not been changed for this long"
					value={String(settings.passwordMaxAgeDays)}
					options={MAX_AGE_OPTIONS}
					onChange={(value) =>
						handleSave({ passwordMaxAgeDays: Number(value) })
					}
				/>
			</SettingsSection>

			<SettingsSection
				title="Vault"
				description="How your passwords are shown"
			>
				<PreferenceSelect
					label="Layout"
					description="Home screen shows entries as icons you can drag into folders"
					value={settings.vaultLayout}
					options={LAYOUT_OPTIONS}
					onChange={handleLayoutChange}
				/>
				<PreferenceSelect
					label="Default sort"
					description="Order of entries in your vault list"
					value={settings.defaultSort}
					options={SORT_OPTIONS}
					onChange={handleSortChange}
				/>
				<PreferenceSwitch
					label="Password strength"
					description="Show strength bars next to your passwords"
					isChecked={settings.showPasswordStrength}
					onChange={(isChecked) =>
						handleSave({ showPasswordStrength: isChecked })
					}
				/>
				<PreferenceSwitch
					label="Website icons"
					description="Fetched from Google, which then sees the sites you have saved"
					isChecked={settings.showFavicons}
					onChange={(isChecked) =>
						handleSave({ showFavicons: isChecked })
					}
				/>
			</SettingsSection>
		</div>
	);
};

export { VaultPreferences };
