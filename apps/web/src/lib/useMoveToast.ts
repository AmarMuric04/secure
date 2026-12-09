import { secure } from "business-logic-secure";

import { useToast } from "@/components/ui";

const useMoveToast = () => {
	const { addToast } = useToast();
	const moveEntries = secure.vault.useMoveEntries();

	const showMoved = ({
		title,
		previous,
		deletedIds,
	}: {
		title: string;
		previous: {
			id: string;
			categoryId: string | null;
			from: string | null;
		}[];
		deletedIds: string[];
	}) => {
		const canUndo = previous.every(
			(move) => !move.categoryId || !deletedIds.includes(move.categoryId),
		);

		addToast({
			type: "success",
			title,
			action: canUndo
				? { label: "Undo", onClick: () => moveEntries.mutate(previous) }
				: undefined,
		});
	};

	const showFailed = (error: Error) => {
		addToast({ type: "error", title: "Not moved", message: error.message });
	};

	return { showMoved, showFailed };
};

export { useMoveToast };
