import { toBase64 } from "../encoding";

const encryptEntry = async ({
	vaultKey,
	entry,
	additionalData,
}: {
	vaultKey: CryptoKey;
	entry: unknown;
	additionalData?: string;
}) => {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ciphertext = await crypto.subtle.encrypt(
		additionalData === undefined
			? { name: "AES-GCM", iv }
			: {
					name: "AES-GCM",
					iv,
					additionalData: new TextEncoder().encode(additionalData),
				},
		vaultKey,
		new TextEncoder().encode(JSON.stringify(entry)),
	);

	return { encryptedData: toBase64(ciphertext), iv: toBase64(iv) };
};

export { encryptEntry };
