import { apiError } from "./errors";

const ROTATED_FORMAT = 3;

const keyChanged = () =>
	apiError({
		status: 409,
		code: "KEY_CHANGED",
		message: "Your master password changed. Unlock again.",
	});

const assertKnownEpoch = ({
	auth,
	keyEpoch = 0,
}: {
	auth: { keyEpoch: number; previousKeyEpochs: number[] };
	keyEpoch?: number;
}) => {
	if (
		keyEpoch !== auth.keyEpoch &&
		!auth.previousKeyEpochs.includes(keyEpoch)
	) {
		throw keyChanged();
	}

	return keyEpoch;
};

const assertCurrentEpoch = ({
	auth,
	keyEpoch = 0,
}: {
	auth: { keyEpoch: number };
	keyEpoch?: number;
}) => {
	if (keyEpoch !== auth.keyEpoch) {
		throw keyChanged();
	}

	return keyEpoch;
};

const matchEpoch = (keyEpoch: number) =>
	keyEpoch === 0 ? { $in: [0, null] } : keyEpoch;

const matchStaleEpoch = (keyEpoch: number) => ({
	keyEpoch: { $nin: keyEpoch === 0 ? [0, null] : [keyEpoch] },
});

export {
	assertCurrentEpoch,
	assertKnownEpoch,
	keyChanged,
	matchEpoch,
	matchStaleEpoch,
	ROTATED_FORMAT,
};
