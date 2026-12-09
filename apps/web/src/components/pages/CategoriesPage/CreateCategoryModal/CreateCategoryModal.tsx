import { secure } from "business-logic-secure";

import { CategoryFormModal } from "@/components/shared/CategoryFormModal";
import { useToast } from "@/components/ui";

const NEW_CATEGORY_VALUES = {
	name: "",
	icon: "folder",
	color: "#6b7280",
	isPrivate: false,
};

const CreateCategoryModal: React.FC<{ onClose: () => void }> = ({
	onClose,
}) => {
	const createCategory = secure.vault.useCreateCategory();
	const { addToast } = useToast();

	const handleSubmit = (values: {
		name: string;
		icon: string;
		color: string;
		isPrivate: boolean;
	}) => {
		createCategory.mutate(
			{ ...values, isAutoNamed: false },
			{
				onSuccess: () => {
					onClose();
					addToast({
						type: "success",
						title: "Category created",
						message: `${values.name} is ready to use`,
					});
				},
			},
		);
	};

	return (
		<CategoryFormModal
			title="New category"
			submitLabel="Create"
			initialValues={NEW_CATEGORY_VALUES}
			isSubmitting={createCategory.isPending}
			errorMessage={createCategory.error?.message}
			onEdit={createCategory.reset}
			onSubmit={handleSubmit}
			onClose={onClose}
		/>
	);
};

export { CreateCategoryModal };
