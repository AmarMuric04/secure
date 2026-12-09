import { useQuery } from "@tanstack/react-query";

import { passwordStrengthQueryOptions } from "./queryOptions";

const usePasswordStrength = (password: string) => {
	const {
		data: checkStrength,
		isError,
		refetch,
	} = useQuery(passwordStrengthQueryOptions());

	return {
		strength: checkStrength && password ? checkStrength(password) : null,
		isError,
		retry: refetch,
	};
};

export { usePasswordStrength };
