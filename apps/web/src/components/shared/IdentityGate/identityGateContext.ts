import { createContext, use } from "react";

const IdentityGateContext = createContext<
	((entry?: { requiresPasskey: boolean }) => Promise<boolean>) | null
>(null);

const useIdentityGate = () => {
	const confirmAccess = use(IdentityGateContext);

	if (!confirmAccess) {
		throw new Error("useIdentityGate must be used inside the vault");
	}

	return confirmAccess;
};

export { IdentityGateContext, useIdentityGate };
