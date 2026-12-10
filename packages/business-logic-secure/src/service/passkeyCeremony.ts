import {
	startAuthentication,
	startRegistration,
} from "@simplewebauthn/browser";
import type { getPasskeys } from "secure-service";

import { isUserVerified, toBase64Url } from "./passkeyGate";

const PASSKEY_ERRORS = {
	NotAllowedError: {
		code: "PASSKEY_CANCELLED",
		message: "The passkey prompt was closed or timed out. Try again.",
	},
	InvalidStateError: {
		code: "PASSKEY_EXISTS",
		message: "This device already has a passkey for Tessera.",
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

const confirmWithPasskey = async (
	passkeys: Awaited<ReturnType<typeof getPasskeys>>["passkeys"],
) => {
	const response = await signWithPasskey({
		challenge: toBase64Url(crypto.getRandomValues(new Uint8Array(32))),
		allowCredentials: passkeys.map(({ credentialId, transports }) => ({
			id: credentialId,
			type: "public-key",
			transports,
		})),
		userVerification: "required",
		timeout: 60_000,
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
};

export { confirmWithPasskey, createPasskey, signWithPasskey };
