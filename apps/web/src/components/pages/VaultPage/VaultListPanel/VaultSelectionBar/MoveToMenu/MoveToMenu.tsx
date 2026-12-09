import type { decryptVault } from "business-logic-secure";
import { FolderInput, FolderMinus, FolderPlus } from "lucide-react";
import { useRef } from "react";

import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui";

const MoveToMenu: React.FC<{
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	isDisabled: boolean;
	isMoving: boolean;
	onMove: (categoryId: string | null) => void;
	onCreateCategory: () => void;
}> = ({ categories, isDisabled, isMoving, onMove, onCreateCategory }) => {
	const isOpeningFormRef = useRef(false);

	const sortedCategories = categories.toSorted(($first, $second) =>
		$first.name.localeCompare($second.name),
	);

	const handleCreateCategory = () => {
		isOpeningFormRef.current = true;
	};

	const handleCloseAutoFocus = (event: Event) => {
		if (!isOpeningFormRef.current) {
			return;
		}

		event.preventDefault();
		isOpeningFormRef.current = false;
		onCreateCategory();
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button size="sm" disabled={isDisabled} isLoading={isMoving}>
					<FolderInput />
					Move to…
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				side="top"
				onCloseAutoFocus={handleCloseAutoFocus}
				className="max-h-80 w-52 overflow-y-auto rounded-xl"
			>
				{sortedCategories.map((category) => (
					<DropdownMenuItem
						key={category.id}
						onSelect={() => onMove(category.id)}
					>
						<span className="truncate">{category.name}</span>
					</DropdownMenuItem>
				))}
				{sortedCategories.length > 0 && <DropdownMenuSeparator />}
				<DropdownMenuItem onSelect={() => onMove(null)}>
					<FolderMinus />
					No category
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={handleCreateCategory}>
					<FolderPlus />
					New category…
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};

export { MoveToMenu };
