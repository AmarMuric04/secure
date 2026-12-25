import { ENSURE_KEEPER_MESSAGE } from "@/lib/keeperMessages";

const KEEPER_URL = "offscreen.html";

let pendingKeeper: Promise<void> | null = null;

const createKeeper = async () => {
	const contexts = await chrome.runtime.getContexts({
		contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
	});

	if (contexts.length > 0) {
		return;
	}

	await chrome.offscreen.createDocument({
		url: KEEPER_URL,
		reasons: [chrome.offscreen.Reason.CLIPBOARD],
		justification:
			"Clears copied passwords from the clipboard and keeps the vault unlocked until auto-lock.",
	});
};

const ensureKeeper = () => {
	pendingKeeper ??= createKeeper().finally(() => {
		pendingKeeper = null;
	});

	return pendingKeeper;
};

chrome.runtime.onMessage.addListener(
	($message: unknown, _sender, $sendResponse: (reply: boolean) => void) => {
		if ($message !== ENSURE_KEEPER_MESSAGE) {
			return false;
		}

		ensureKeeper().then(
			() => $sendResponse(true),
			(error: unknown) => {
				console.error("Failed to start the keeper", error);
				$sendResponse(false);
			},
		);

		return true;
	},
);
