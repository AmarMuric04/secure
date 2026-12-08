import {
	startAuthentication,
	startRegistration,
} from "@simplewebauthn/browser";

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

export { createPasskey, signWithPasskey };
