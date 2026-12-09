import { type decryptVault, secure } from "business-logic-secure";
import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";

import { CategoryFormModal } from "@/components/shared/CategoryFormModal";
import { Button } from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";
import { useMoveToast } from "@/lib/useMoveToast";

import { MoveToMenu } from "./MoveToMenu";

const NEW_CATEGORY_VALUES = {
	name: "",
	icon: "folder",
	color: "#6b7280",
	isPrivate: false,
};

const toEntryCount = (count: number) =>
	`${count} ${count === 1 ? "entry" : "entries"}`;

const VaultSelectionBar: React.FC<{
	vault: Awaited<ReturnType<typeof decryptVault>>;
	checkedIds: string[];
	isAllChecked: boolean;
	onCheckAll: () => void;
	onCheckNone: () => void;
	onDone: () => void;
}> = ({ vault, checkedIds, isAllChecked, onCheckAll, onCheckNone, onDone }) => {
	const moveEntries = secure.vault.useMoveEntries();
	const createCategory = secure.vault.useCreateCategory();
	const { showMoved, showFailed } = useMoveToast();
	const isReducedMotion = useReducedMotion();

	const [isCreatingCategory, setIsCreatingCategory] = useState(false);

	const checkedCount = checkedIds.length;

	const moveChecked = ({
		categoryId,
		categoryName,
	}: {
		categoryId: string | null;
		categoryName: string | undefined;
	}) => {
		const moves = vault.passwords
			.filter(
				(entry) =>
					checkedIds.includes(entry.id) &&
					entry.categoryId !== categoryId,
			)
			.map((entry) => ({
				id: entry.id,
				categoryId,
				from: entry.categoryId,
			}));

		if (moves.length === 0) {
			onDone();

			return;
		}

		moveEntries.mutate(moves, {
			onSuccess: (result) => {
				showMoved({
					title: categoryName
						? `Moved ${toEntryCount(moves.length)} to ${categoryName}`
						: `Took ${toEntryCount(moves.length)} out of their categories`,
					...result,
				});
				onDone();
			},
			onError: showFailed,
		});
	};

	const handleMove = (categoryId: string | null) => {
		moveChecked({
			categoryId,
			categoryName: vault.categories.find(
				(category) => category.id === categoryId,
			)?.name,
		});
	};

	const handleCreateCategory = (values: {
		name: string;
		icon: string;
		color: string;
		isPrivate: boolean;
	}) => {
		createCategory.mutate(
			{ ...values, isAutoNamed: false },
			{
				onSuccess: ({ category }) => {
					setIsCreatingCategory(false);
					moveChecked({
						categoryId: category.id,
						categoryName: values.name,
					});
				},
			},
		);
	};

	return (
		<>
			<motion.div
				initial={
					isReducedMotion ? { opacity: 0 } : { y: "100%", opacity: 0 }
				}
				animate={{ y: 0, opacity: 1 }}
				transition={{ duration: 0.25, ease: EASE_OUT }}
				className="flex items-center gap-1 border-t border-border px-3 py-2.5"
			>
				<button
					type="button"
					aria-label="Stop selecting"
					onClick={onDone}
					className="grid size-7 place-items-center rounded-md text-subtle transition-colors hover:bg-accent hover:text-foreground"
				>
					<X className="size-3.5" />
				</button>

				<span className="mr-1 text-sm font-medium whitespace-nowrap tabular-nums">
					{checkedCount} selected
				</span>

				<Button
					variant="ghost"
					size="sm"
					onClick={isAllChecked ? onCheckNone : onCheckAll}
				>
					{isAllChecked ? "Select none" : "Select all"}
				</Button>

				<span className="ml-auto">
					<MoveToMenu
						categories={vault.categories}
						isDisabled={checkedCount === 0}
						isMoving={moveEntries.isPending}
						onMove={handleMove}
						onCreateCategory={() => setIsCreatingCategory(true)}
					/>
				</span>
			</motion.div>

			{isCreatingCategory && (
				<CategoryFormModal
					title="New category"
					submitLabel={`Create and move ${toEntryCount(checkedCount)}`}
					initialValues={NEW_CATEGORY_VALUES}
					isSubmitting={createCategory.isPending}
					errorMessage={createCategory.error?.message}
					onEdit={createCategory.reset}
					onSubmit={handleCreateCategory}
					onClose={() => setIsCreatingCategory(false)}
				/>
			)}
		</>
	);
};

export { VaultSelectionBar };
