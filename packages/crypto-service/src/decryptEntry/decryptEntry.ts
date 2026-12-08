import { fromBase64 } from "../encoding";

const decryptEntry = async ({
	vaultKey,
	encryptedData,
	iv,
	additionalData,
}: {
	vaultKey: CryptoKey;
	encryptedData: string;
	iv: string;
	additionalData?: string;
}) => {
	const plaintext = await crypto.subtle.decrypt(
		additionalData === undefined
			? { name: "AES-GCM", iv: fromBase64(iv) }
			: {
					name: "AES-GCM",
					iv: fromBase64(iv),
					additionalData: new TextEncoder().encode(additionalData),
				},
		vaultKey,
		fromBase64(encryptedData),
	);
	const entry: unknown = JSON.parse(new TextDecoder().decode(plaintext));

	return entry;
};

export { decryptEntry };
