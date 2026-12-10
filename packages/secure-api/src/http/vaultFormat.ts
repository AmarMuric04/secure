import { apiError } from "./errors";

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

const assertSealedAccount = (minClientVersion: number) => {
	if (minClientVersion < SEALED_FORMAT) {
		throw apiError({
			status: 409,
			code: "CLIENT_OUTDATED",
			message: "Tessera was updated. Reload the page to continue.",
		});
	}
};

export {
	assertSealedAccount,
	NOT_SEALED,
	PLAINTEXT_CATEGORY_COLUMNS,
	PLAINTEXT_ENTRY_COLUMNS,
	SEALED_FORMAT,
};
