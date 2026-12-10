import {
	startAuthentication,
	startRegistration,
} from "@simplewebauthn/browser";
import type { getPasskeys } from "secure-service";

import { isUserVerified, readPrfOutput, toBase64Url } from "./passkeyGate";

const PASSKEY_ERRORS = {
	NotAllowedError: {
		code: "PASSKEY_CANCELLED",
		message: "The passkey prompt was closed or timed out. Try again.",
	},
	InvalidStateError: {
		code: "PASSKEY_EXISTS",
		message: "This device already has a passkey for Sealed.",
	},
};

const PASSKEY_UNSUPPORTED = {
	code: "PASSKEY_UNSUPPORTED",
	message:
		"This browser couldn't use a passkey. Try another browser or device.",
};

const toPasskeyError = (error: unknown) => {
	const name = error instanceof Error ? error.name : "";
	const { code, message } =
		name === "NotAllowedError" || name === "InvalidStateError"
			? PASSKEY_ERRORS[name]
			: PASSKEY_UNSUPPORTED;

	return new Error(message, { cause: { status: 0, code } });
};

const createPasskey = (
	optionsJSON: Parameters<typeof startRegistration>[0]["optionsJSON"],
) =>
	startRegistration({ optionsJSON }).catch((error: unknown) => {
		throw toPasskeyError(error);
	});

const signWithPasskey = (
	optionsJSON: Parameters<typeof startAuthentication>[0]["optionsJSON"],
) =>
	startAuthentication({ optionsJSON }).catch((error: unknown) => {
		throw toPasskeyError(error);
	});

const toPasskeyRequest = (
	passkeys: {
		credentialId: string;
		transports?: Awaited<
			ReturnType<typeof getPasskeys>
		>["passkeys"][number]["transports"];
	}[],
) => ({
	challenge: toBase64Url(crypto.getRandomValues(new Uint8Array(32))),
	allowCredentials: passkeys.map(({ credentialId, transports }) => ({
		id: credentialId,
		type: "public-key" as const,
		transports,
	})),
	userVerification: "required" as const,
	timeout: 60_000,
});

const signWithOwnPasskey = async ({
	passkeys,
	extensions,
}: {
	passkeys: Parameters<typeof toPasskeyRequest>[0];
	extensions?: AuthenticationExtensionsClientInputs;
}) => {
	const response = await signWithPasskey({
		...toPasskeyRequest(passkeys),
		extensions,
	});
	const isOwnPasskey = passkeys.some(
		({ credentialId }) => credentialId === response.id,
	);

	if (!isOwnPasskey || !isUserVerified(response.response.authenticatorData)) {
		throw new Error(
			"That passkey couldn't confirm it's you. Use your device's lock when asked.",
			{ cause: { status: 0, code: "PASSKEY_NOT_VERIFIED" } },
		);
	}

	return response;
};

const confirmWithPasskey = async (
	passkeys: Awaited<ReturnType<typeof getPasskeys>>["passkeys"],
) => {
	await signWithOwnPasskey({ passkeys });
};

const evaluatePasskeyPrf = async ({
	passkeys,
	prfSalt,
}: {
	passkeys: Parameters<typeof toPasskeyRequest>[0];
	prfSalt: Uint8Array<ArrayBuffer>;
}) => {
	const response = await signWithOwnPasskey({
		passkeys,
		extensions: { prf: { eval: { first: prfSalt } } },
	});
	const prfOutput = readPrfOutput(response.clientExtensionResults);

	if (!prfOutput) {
		throw new Error(
			"This passkey can't protect an offline copy. Use a passkey saved in iCloud Keychain or Google Password Manager on an up-to-date browser.",
			{ cause: { status: 0, code: "PASSKEY_PRF_UNSUPPORTED" } },
		);
	}

	return { credentialId: response.id, prfOutput };
};

export {
	confirmWithPasskey,
	createPasskey,
	evaluatePasskeyPrf,
	signWithPasskey,
};
