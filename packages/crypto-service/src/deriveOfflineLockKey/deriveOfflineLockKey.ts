const OFFLINE_LOCK_INFO = "sealed:offline-keys:v1";

const deriveOfflineLockKey = async (prfOutput: Uint8Array<ArrayBuffer>) => {
	const inputKey = await crypto.subtle.importKey(
		"raw",
		prfOutput,
		"HKDF",
		false,
		["deriveKey"],
	);

	return crypto.subtle.deriveKey(
		{
			name: "HKDF",
			hash: "SHA-256",
			salt: new Uint8Array(32),
			info: new TextEncoder().encode(OFFLINE_LOCK_INFO),
		},
		inputKey,
		{ name: "AES-GCM", length: 256 },
		false,
		["encrypt", "decrypt"],
	);
};

export { deriveOfflineLockKey, OFFLINE_LOCK_INFO };
