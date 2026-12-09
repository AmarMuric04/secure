import { useId } from "react";

import { Checkbox } from "@/components/ui";

const PrivateField: React.FC<{
	isChecked: boolean;
	onChange: (isChecked: boolean) => void;
}> = ({ isChecked, onChange }) => {
	const id = useId();

	const handleCheckedChange = (checked: boolean | "indeterminate") =>
		onChange(checked === true);

	return (
		<div className="flex items-start gap-3">
			<Checkbox
				id={id}
				checked={isChecked}
				className="mt-0.5"
				onCheckedChange={handleCheckedChange}
			/>
			<div className="text-[13px] leading-snug">
				<label htmlFor={id} className="text-foreground">
					Private
				</label>
				<p className="text-subtle">
					Its entries stay out of lists, search and counts until you
					unlock with your passkey or master password.
				</p>
			</div>
		</div>
	);
};

export { PrivateField };
