import { secure } from "business-logic-secure";
import { useEffect } from "react";

const useRestartPrivateTimer = (
	category: { id: string; isPrivate: boolean } | undefined,
) => {
	const { isOpen, open } = secure.vault.usePrivateCategories();

	const isShown = !!category?.isPrivate && isOpen;
	const categoryId = category?.id;

	useEffect(() => {
		if (isShown) {
			open();
		}
	}, [isShown, categoryId, open]);
};

export { useRestartPrivateTimer };
