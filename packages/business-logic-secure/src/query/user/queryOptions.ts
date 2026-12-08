import { queryOptions } from "@tanstack/react-query";
import { getMfaSetup, getPasskeys } from "secure-service";

const mfaSetupQueryOptions = () =>
	queryOptions({
		queryKey: ["mfaSetup"],
		queryFn: getMfaSetup,
		staleTime: Infinity,
		gcTime: 0,
		retry: false,
	});

const passkeysQueryOptions = () =>
	queryOptions({
		queryKey: ["passkeys"],
		queryFn: getPasskeys,
		select: (data) => data.passkeys,
		staleTime: 30_000,
	});

export { mfaSetupQueryOptions, passkeysQueryOptions };
