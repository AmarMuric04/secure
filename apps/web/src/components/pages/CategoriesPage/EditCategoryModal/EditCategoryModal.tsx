import { type decryptVault, secure } from "business-logic-secure";

import { CategoryFormModal } from "@/components/shared/CategoryFormModal";
import { useToast } from "@/components/ui";

const EditCategoryModal: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	onClose: () => void;
}> = ({ category, onClose }) => {
	const updateCategory = secure.vault.useUpdateCategory();
	const { addToast } = useToast();

	const handleSubmit = (values: {
		name: string;
		icon: string;
		color: string;
	}) => {
		updateCategory.mutate(
			{
				...category,
				...values,
				isAutoNamed:
					category.isAutoNamed && values.name === category.name,
			},
			{
				onSuccess: () => {
					onClose();
					addToast({
						type: "success",
						title: "Category updated",
						message: `${values.name} was updated`,
					});
				},
			},
		);
	};

	return (
		<CategoryFormModal
			title="Edit category"
			submitLabel="Save changes"
			initialValues={category}
			isSubmitting={updateCategory.isPending}
			errorMessage={updateCategory.error?.message}
			onEdit={updateCategory.reset}
			onSubmit={handleSubmit}
			onClose={onClose}
		/>
	);
};

export { EditCategoryModal };
