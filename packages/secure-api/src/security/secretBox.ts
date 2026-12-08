import {
	createCipheriv,
	createDecipheriv,
	hkdfSync,
	randomBytes,
} from "node:crypto";

import { getEnv } from "../env";

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;
const TAG_BYTES = 16;

let cachedKey: Buffer | undefined;

const readKey = () => {
	cachedKey ??= Buffer.from(
		hkdfSync(
			"sha256",
			getEnv().MFA_ENCRYPTION_KEY,
			"",
			"sealed:mfa-secret",
			32,
		),
	);

	return cachedKey;
};

const toAdditionalData = (userId: string) =>
	Buffer.from(`sealed:mfa:${userId}`);

const isSealedSecret = (value: string) => value.startsWith(`${VERSION}.`);

const sealSecret = ({ secret, userId }: { secret: string; userId: string }) => {
	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv(ALGORITHM, readKey(), iv);

	cipher.setAAD(toAdditionalData(userId));

	const ciphertext = Buffer.concat([
		cipher.update(secret, "utf8"),
		cipher.final(),
		cipher.getAuthTag(),
	]);

	return [
		VERSION,
		iv.toString("base64url"),
		ciphertext.toString("base64url"),
	].join(".");
};

const openSecret = ({ value, userId }: { value: string; userId: string }) => {
	if (!isSealedSecret(value)) {
		throw new Error("This two-factor secret isn't encrypted");
	}

	const [, encodedIv = "", encodedCiphertext = ""] = value.split(".");
	const sealed = Buffer.from(encodedCiphertext, "base64url");
	const decipher = createDecipheriv(
		ALGORITHM,
		readKey(),
		Buffer.from(encodedIv, "base64url"),
	);

	decipher.setAAD(toAdditionalData(userId));
	decipher.setAuthTag(sealed.subarray(-TAG_BYTES));

	return Buffer.concat([
		decipher.update(sealed.subarray(0, -TAG_BYTES)),
		decipher.final(),
	]).toString("utf8");
};

export { isSealedSecret, openSecret, sealSecret };
