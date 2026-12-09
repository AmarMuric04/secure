import { resolveOfflineCopyEnabled } from "./service/offlineCopy";

const PREFERENCE_KEY = "secure:offline-copy";
const STANDALONE_QUERY = "(display-mode: standalone)";

let isSavedCopyInUse = false;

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
	resolveOfflineCopyEnabled({
		storedValue: window.localStorage.getItem(PREFERENCE_KEY),
		isStandalone: window.matchMedia(STANDALONE_QUERY).matches,
	});

const writeOfflineCopyEnabled = (isEnabled: boolean) => {
	window.localStorage.setItem(PREFERENCE_KEY, isEnabled ? "on" : "off");
	notify();
};

const markSavedCopyInUse = (isInUse: boolean) => {
	if (isSavedCopyInUse === isInUse) {
		return;
	}

	isSavedCopyInUse = isInUse;
	notify();
};

const readIsOffline = () => !navigator.onLine || isSavedCopyInUse;

export {
	markSavedCopyInUse,
	readIsOffline,
	readOfflineCopyEnabled,
	subscribeToOfflineState,
	writeOfflineCopyEnabled,
};
