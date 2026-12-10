import {
	mayHoldOfflineCopy,
	resolveOfflineCopyEnabled,
} from "./service/offlineCopy";

const PREFERENCE_KEY = "secure:offline-copy";
const STANDALONE_QUERY = "(display-mode: standalone)";

let isSavedCopyInUse = false;
let hasLockedKeys: boolean | null = null;

const listeners = new Set<() => void>();

const notify = () => {
	for (const listener of listeners) {
		listener();
	}
};

const subscribeToOfflineState = (listener: () => void) => {
	listeners.add(listener);
	window.addEventListener("online", listener);
	window.addEventListener("offline", listener);
	window.addEventListener("storage", listener);

	return () => {
		listeners.delete(listener);
		window.removeEventListener("online", listener);
		window.removeEventListener("offline", listener);
		window.removeEventListener("storage", listener);
	};
};

const readOfflineCopyEnabled = () =>
	resolveOfflineCopyEnabled(window.localStorage.getItem(PREFERENCE_KEY));

const readIsInstalledApp = () => window.matchMedia(STANDALONE_QUERY).matches;

const readMayHoldOfflineCopy = () =>
	mayHoldOfflineCopy({
		storedValue: window.localStorage.getItem(PREFERENCE_KEY),
		isInstalledApp: readIsInstalledApp(),
	});

const writeOfflineCopyEnabled = (isEnabled: boolean) => {
	window.localStorage.setItem(PREFERENCE_KEY, isEnabled ? "on" : "off");
	notify();
};

const keepLegacyOfflineCopyOn = () => {
	if (window.localStorage.getItem(PREFERENCE_KEY) !== null) {
		return;
	}

	writeOfflineCopyEnabled(true);
};

const markLockedKeysSaved = (isSaved: boolean) => {
	if (hasLockedKeys === isSaved) {
		return;
	}

	hasLockedKeys = isSaved;
	notify();
};

const readNeedsRefresh = () =>
	readOfflineCopyEnabled() && hasLockedKeys === false;

const markSavedCopyInUse = (isInUse: boolean) => {
	if (isSavedCopyInUse === isInUse) {
		return;
	}

	isSavedCopyInUse = isInUse;
	notify();
};

const readIsOffline = () => !navigator.onLine || isSavedCopyInUse;

export {
	keepLegacyOfflineCopyOn,
	markLockedKeysSaved,
	markSavedCopyInUse,
	readIsInstalledApp,
	readIsOffline,
	readMayHoldOfflineCopy,
	readNeedsRefresh,
	readOfflineCopyEnabled,
	subscribeToOfflineState,
	writeOfflineCopyEnabled,
};
