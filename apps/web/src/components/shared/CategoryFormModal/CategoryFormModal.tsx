import { useState } from "react";

import { CategoryFields } from "@/components/shared/CategoryFields";
import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { FormError } from "@/components/shared/FormError";
import { Button, Modal } from "@/components/ui";

import { PrivateField } from "./PrivateField";

const CategoryFormModal: React.FC<{
	title: string;
	submitLabel: string;
	initialValues: {
		name: string;
		icon: string;
		color: string;
		isPrivate: boolean;
	};
	isSubmitting: boolean;
	errorMessage: string | undefined;
	onEdit: () => void;
	onSubmit: (values: {
		name: string;
		icon: string;
		color: string;
		isPrivate: boolean;
	}) => void;
	onClose: () => void;
}> = ({
	title,
	submitLabel,
	initialValues,
	isSubmitting,
	errorMessage,
	onEdit,
	onSubmit,
	onClose,
}) => {
	const [name, setName] = useState(initialValues.name);
	const [icon, setIcon] = useState(initialValues.icon);
	const [color, setColor] = useState(initialValues.color);
	const [isPrivate, setIsPrivate] = useState(initialValues.isPrivate);

	const isReady = name.trim().length > 0;

	const handleNameChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setName(event.target.value);
		onEdit();
	};

	const handleIconChange = (value: string) => {
		setIcon(value);
		onEdit();
	};

	const handleColorChange = (value: string) => {
		setColor(value);
		onEdit();
	};

	const handlePrivateChange = (isChecked: boolean) => {
		setIsPrivate(isChecked);
		onEdit();
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (!isReady) {
			return;
		}

		onSubmit({ name: name.trim(), icon, color, isPrivate });
	};

	return (
		<Modal isOpen title={title} onClose={onClose}>
			<form className="space-y-6" onSubmit={handleSubmit}>
				<div className="flex items-center gap-3">
					<CategoryIcon icon={icon} color={color} />
					<input
						aria-label="Name"
						placeholder="Category name"
						autoFocus
						value={name}
						onChange={handleNameChange}
						className="h-10 min-w-0 flex-1 border-b border-input bg-transparent text-lg font-medium tracking-tight outline-none placeholder:text-subtle focus:border-foreground"
					/>
				</div>

				<CategoryFields
					icon={icon}
					color={color}
					onIconChange={handleIconChange}
					onColorChange={handleColorChange}
				/>

				<PrivateField
					isChecked={isPrivate}
					onChange={handlePrivateChange}
				/>

				<FormError message={errorMessage} />

				<div className="flex justify-end gap-2">
					<Button type="button" variant="ghost" onClick={onClose}>
						Cancel
					</Button>
					<Button
						type="submit"
						disabled={!isReady}
						isLoading={isSubmitting}
					>
						{submitLabel}
					</Button>
				</div>
			</form>
		</Modal>
	);
};

export { CategoryFormModal };
