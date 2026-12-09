import { useSyncExternalStore } from "react";

let keyring: {
	vaultKey: CryptoKey;
	keyEpoch: number;
	previousKeys: { epoch: number; key: CryptoKey }[];
} | null = null;
let generation = 0;
let pendingUnlock: (() => Promise<NonNullable<typeof keyring>>) | null = null;
let identityConfirmedAt: number | null = null;
let arePrivateCategoriesOpen = false;

const listeners = new Set<() => void>();

const notify = () => {
	for (const listener of listeners) {
		listener();
	}
};

const subscribe = (listener: () => void) => {
	listeners.add(listener);

	return () => {
		listeners.delete(listener);
	};
};

const getKeyring = () => {
	if (!keyring) {
		throw new Error("The vault is locked");
	}

	return keyring;
};

const getVaultKey = () => getKeyring().vaultKey;

const getKeyEpoch = () => getKeyring().keyEpoch;

const getKeyForEpoch = (epoch: number) => {
	const { vaultKey, keyEpoch, previousKeys } = getKeyring();

	if (epoch === keyEpoch) {
		return vaultKey;
	}

	const previous = previousKeys.find(
		(candidate) => candidate.epoch === epoch,
	);

	if (!previous) {
		throw new Error("This record uses a key that is no longer available");
	}

	return previous.key;
};

const hasPreviousKeys = () => getKeyring().previousKeys.length > 0;

const forgetPreviousKeys = () => {
	if (keyring) {
		keyring = { ...keyring, previousKeys: [] };
	}
};

const getVaultGeneration = () => generation;

const markIdentityConfirmed = () => {
	identityConfirmedAt = Date.now();
};

const readIdentityConfirmedAt = () => identityConfirmedAt;

const openVault = (next: NonNullable<typeof keyring>) => {
	keyring = next;
	pendingUnlock = null;
	identityConfirmedAt = null;
	arePrivateCategoriesOpen = false;
	generation += 1;
	notify();
};

const closeVault = () => {
	keyring = null;
	pendingUnlock = null;
	identityConfirmedAt = null;
	arePrivateCategoriesOpen = false;
	generation += 1;
	notify();
};

const deferUnlock = (unlock: () => Promise<NonNullable<typeof keyring>>) => {
	pendingUnlock = unlock;
};

const runDeferredUnlock = async () => {
	const unlock = pendingUnlock;

	closeVault();

	if (unlock) {
		openVault(await unlock());
	}
};

const setPrivateCategoriesOpen = (isOpen: boolean) => {
	if (isOpen && !keyring) {
		throw new Error("The vault is locked");
	}

	arePrivateCategoriesOpen = isOpen;
	notify();
};

const useArePrivateCategoriesOpen = () =>
	useSyncExternalStore(
		subscribe,
		() => arePrivateCategoriesOpen,
		() => false,
	);

const useIsVaultUnlocked = () =>
	useSyncExternalStore(
		subscribe,
		() => keyring !== null,
		() => false,
	);

const useVaultGeneration = () =>
	useSyncExternalStore(subscribe, getVaultGeneration, getVaultGeneration);

export {
	closeVault,
	deferUnlock,
	forgetPreviousKeys,
	getKeyEpoch,
	getKeyForEpoch,
	getVaultGeneration,
	getVaultKey,
	hasPreviousKeys,
	markIdentityConfirmed,
	openVault,
	readIdentityConfirmedAt,
	runDeferredUnlock,
	setPrivateCategoriesOpen,
	useArePrivateCategoriesOpen,
	useIsVaultUnlocked,
	useVaultGeneration,
};
