import { apiError } from "./errors";

const LEGACY_FORMAT = 1;
const SEALED_FORMAT = 2;

const PLAINTEXT_ENTRY_COLUMNS = {
	tags: "",
	favorite: "",
	passwordStrength: "",
	isCompromised: "",
	isReused: "",
	lastUsedAt: "",
	passwordChangedAt: "",
};

const NOT_SEALED = { encryptionVersion: { $ne: SEALED_FORMAT } };

const PLAINTEXT_CATEGORY_COLUMNS = { name: "", icon: "", color: "" };

const isSealedAccount = (minClientVersion: number) =>
	minClientVersion >= SEALED_FORMAT;

const formatMismatch = () =>
	apiError({
		status: 409,
		code: "CLIENT_OUTDATED",
		message: "Sealed was updated. Reload the page to continue.",
	});

const assertWriteFormat = ({
	minClientVersion,
	encryptionVersion = LEGACY_FORMAT,
}: {
	minClientVersion: number;
	encryptionVersion?: number;
}) => {
	if (
		isSealedAccount(minClientVersion) !==
		(encryptionVersion === SEALED_FORMAT)
	) {
		throw formatMismatch();
	}
};

const assertSealedAccount = (minClientVersion: number) => {
	if (!isSealedAccount(minClientVersion)) {
		throw formatMismatch();
	}
};

export {
	assertSealedAccount,
	assertWriteFormat,
	LEGACY_FORMAT,
	NOT_SEALED,
	PLAINTEXT_CATEGORY_COLUMNS,
	PLAINTEXT_ENTRY_COLUMNS,
	SEALED_FORMAT,
};
