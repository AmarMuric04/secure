import { fromBase64, toBase64 } from "./encoding";

const PREVIOUS_KEY_FORMAT = "v1";

const toPreviousKeyContext = (epoch: number) =>
	new TextEncoder().encode(`sealed:previous-key:v1:${epoch}`);

const sealPreviousKey = async ({
	vaultKey,
	epoch,
	material,
}: {
	vaultKey: CryptoKey;
	epoch: number;
	material: ArrayBuffer;
}) => {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ciphertext = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv, additionalData: toPreviousKeyContext(epoch) },
		vaultKey,
		material,
	);

	return `${PREVIOUS_KEY_FORMAT}.${toBase64(iv)}.${toBase64(ciphertext)}`;
};

const openPreviousKeyMaterial = ({
	vaultKey,
	epoch,
	encryptedKey,
}: {
	vaultKey: CryptoKey;
	epoch: number;
	encryptedKey: string;
}) => {
	const [version, iv, ciphertext] = encryptedKey.split(".");

	if (version !== PREVIOUS_KEY_FORMAT || !iv || !ciphertext) {
		throw new Error("Unsupported previous key format");
	}

	return crypto.subtle.decrypt(
		{
			name: "AES-GCM",
			iv: fromBase64(iv),
			additionalData: toPreviousKeyContext(epoch),
		},
		vaultKey,
		fromBase64(ciphertext),
	);
};

export { openPreviousKeyMaterial, sealPreviousKey };
