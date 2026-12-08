import { queryOptions } from "@tanstack/react-query";
import { getMfaOptions, getSession } from "secure-service";

import { writeSessionHint } from "../../sessionHint";

const readSession = async () => {
	const user = await getSession();

	writeSessionHint(!!user);

	return user;
};

const sessionQueryOptions = () =>
	queryOptions({
		queryKey: ["session"],
		queryFn: readSession,
		staleTime: 5 * 60_000,
		retry: false,
	});

const mfaOptionsQueryOptions = ({ mfaToken }: { mfaToken?: string }) =>
	queryOptions({
		queryKey: ["mfaOptions", mfaToken],
		queryFn: () => getMfaOptions({ mfaToken }),
		staleTime: Infinity,
		gcTime: 0,
		retry: false,
	});

export { mfaOptionsQueryOptions, sessionQueryOptions };
