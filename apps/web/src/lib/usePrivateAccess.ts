import { secure } from "business-logic-secure";

import { useIdentityGate } from "@/components/shared/IdentityGate";

const usePrivateAccess = () => {
	const requestAccess = useIdentityGate();
	const privateCategories = secure.vault.usePrivateCategories();

	return async (category?: { isPrivate: boolean }) => {
		if (privateCategories.isOpen || category?.isPrivate === false) {
			return true;
		}

		const isConfirmed = await requestAccess({ requiresPasskey: true });

		if (isConfirmed) {
			privateCategories.open();
		}

		return isConfirmed;
	};
};

export { usePrivateAccess };
