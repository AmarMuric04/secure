const CONFIRMATION_FLOOR_MS = 15_000;
const USER_VERIFIED_FLAG = 0x04;
const FLAGS_OFFSET = 32;
const PRF_OUTPUT_LENGTH = 32;

const toBase64Url = (bytes: Uint8Array) =>
	btoa(String.fromCodePoint(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replace(/=+$/, "");

const fromBase64Url = (value: string) =>
	Uint8Array.from(
		atob(value.replaceAll("-", "+").replaceAll("_", "/")),
		(character) => character.codePointAt(0) ?? 0,
	);

const isUserVerified = (authenticatorData: string) =>
	((fromBase64Url(authenticatorData)[FLAGS_OFFSET] ?? 0) &
		USER_VERIFIED_FLAG) !==
	0;

const readPrfOutput = (
	clientExtensionResults: AuthenticationExtensionsClientOutputs,
) => {
	const first = clientExtensionResults.prf?.results?.first;

	if (first === undefined) {
		return null;
	}

	const output = Uint8Array.from(
		ArrayBuffer.isView(first)
			? new Uint8Array(first.buffer, first.byteOffset, first.byteLength)
			: new Uint8Array(first),
	);

	return output.length === PRF_OUTPUT_LENGTH ? output : null;
};

const isConfirmationFresh = ({
	confirmedAt,
	graceMinutes,
	now,
}: {
	confirmedAt: number | null;
	graceMinutes: number;
	now: number;
}) =>
	confirmedAt !== null &&
	now - confirmedAt < Math.max(graceMinutes * 60_000, CONFIRMATION_FLOOR_MS);

const isPasskeyRequired = ({
	requireForAll,
	entry,
}: {
	requireForAll: boolean;
	entry?: { requiresPasskey: boolean };
}) => requireForAll || (entry?.requiresPasskey ?? false);

export {
	fromBase64Url,
	isConfirmationFresh,
	isPasskeyRequired,
	isUserVerified,
	readPrfOutput,
	toBase64Url,
};
