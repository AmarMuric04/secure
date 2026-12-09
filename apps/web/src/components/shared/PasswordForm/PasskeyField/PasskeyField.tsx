import { Checkbox } from "@/components/ui";

const PasskeyField: React.FC<{
	isChecked: boolean;
	hasPasskey: boolean;
	onChange: (isChecked: boolean) => void;
}> = ({ isChecked, hasPasskey, onChange }) => {
	const handleCheckedChange = (checked: boolean | "indeterminate") =>
		onChange(checked === true);

	return (
		<div className="flex min-h-10 items-start gap-3 py-2.5">
			<Checkbox
				id="entry-passkey"
				checked={isChecked}
				disabled={!hasPasskey && !isChecked}
				className="mt-0.5"
				onCheckedChange={handleCheckedChange}
			/>
			<div className="text-[13px] leading-snug">
				<label htmlFor="entry-passkey" className="text-foreground">
					Always ask for your passkey to show or copy
				</label>
				<p className="text-subtle">
					{hasPasskey
						? "Your master password works too, if the passkey isn’t at hand."
						: "Add a passkey in Settings, Security first."}
				</p>
			</div>
		</div>
	);
};

export { PasskeyField };
