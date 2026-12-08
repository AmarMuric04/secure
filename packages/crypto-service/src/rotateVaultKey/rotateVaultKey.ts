import { openPreviousKeyMaterial, sealPreviousKey } from "../previousKey";
import { sealVaultKey } from "../sealVaultKey";
import { unwrapExtractableKey } from "../unwrapExtractableKey";

const rotateVaultKey = async ({
	currentWrappingKey,
	nextWrappingKey,
	encryptedVaultKey,
	keyEpoch,
	previousKeys,
}: {
	currentWrappingKey: CryptoKey;
	nextWrappingKey: CryptoKey;
	encryptedVaultKey: string;
	keyEpoch: number;
	previousKeys: { epoch: number; encryptedKey: string }[];
}) => {
	const currentKey = await unwrapExtractableKey({
		wrappingKey: currentWrappingKey,
		encryptedVaultKey,
	});
	const retiredKeys = [
		{
			epoch: keyEpoch,
			material: await crypto.subtle.exportKey("raw", currentKey),
		},
		...(await Promise.all(
			previousKeys.map(async ({ epoch, encryptedKey }) => ({
				epoch,
				material: await openPreviousKeyMaterial({
					vaultKey: currentKey,
					epoch,
					encryptedKey,
				}),
			})),
		)),
	];
	const nextKey = await crypto.subtle.generateKey(
		{ name: "AES-GCM", length: 256 },
		true,
		["encrypt", "decrypt"],
	);
	const sealed = await sealVaultKey({
		wrappingKey: nextWrappingKey,
		extractableKey: nextKey,
	});
	const sealedPreviousKeys = await Promise.all(
		retiredKeys.map(async ({ epoch, material }) => ({
			epoch,
			encryptedKey: await sealPreviousKey({
				vaultKey: nextKey,
				epoch,
				material,
			}),
		})),
	);

	return {
		vaultKey: sealed.vaultKey,
		encryptedVaultKey: sealed.encryptedVaultKey,
		keyEpoch: keyEpoch + 1,
		previousKeys: sealedPreviousKeys,
	};
};

export { rotateVaultKey };
