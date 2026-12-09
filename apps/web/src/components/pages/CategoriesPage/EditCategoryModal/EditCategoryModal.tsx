import { type decryptVault, secure } from "business-logic-secure";

import { CategoryFormModal } from "@/components/shared/CategoryFormModal";
import { useToast } from "@/components/ui";
import { usePrivateAccess } from "@/lib/usePrivateAccess";

const EditCategoryModal: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	onClose: () => void;
}> = ({ category, onClose }) => {
	const updateCategory = secure.vault.useUpdateCategory();
	const { addToast } = useToast();
	const requestPrivateAccess = usePrivateAccess();

	const handleSubmit = async (values: {
		name: string;
		icon: string;
		color: string;
		isPrivate: boolean;
	}) => {
		if (!values.isPrivate && !(await requestPrivateAccess(category))) {
			return;
		}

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
			onSubmit={(values) => void handleSubmit(values)}
			onClose={onClose}
		/>
	);
};

export { EditCategoryModal };
