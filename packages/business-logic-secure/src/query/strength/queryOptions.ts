import { queryOptions } from "@tanstack/react-query";

import { loadPasswordStrength } from "../../service/passwordStrength";

const passwordStrengthQueryOptions = () =>
	queryOptions({
		queryKey: ["passwordStrength"],
		queryFn: loadPasswordStrength,
		staleTime: Number.POSITIVE_INFINITY,
		gcTime: Number.POSITIVE_INFINITY,
		structuralSharing: false,
	});

export { passwordStrengthQueryOptions };
