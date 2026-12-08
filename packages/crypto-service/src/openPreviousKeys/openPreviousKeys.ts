import { openPreviousKeyMaterial } from "../previousKey";

const openPreviousKeys = ({
	vaultKey,
	previousKeys,
}: {
	vaultKey: CryptoKey;
	previousKeys: { epoch: number; encryptedKey: string }[];
}) =>
	Promise.all(
		previousKeys.map(async ({ epoch, encryptedKey }) => ({
			epoch,
			key: await crypto.subtle.importKey(
				"raw",
				await openPreviousKeyMaterial({
					vaultKey,
					epoch,
					encryptedKey,
				}),
				{ name: "AES-GCM", length: 256 },
				false,
				["encrypt", "decrypt"],
			),
		})),
	);

export { openPreviousKeys };
