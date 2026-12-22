import type { z } from "zod";

import {
	type keyringSchema,
	listenToPopup,
	sendToPopup,
} from "@/lib/keeperChannel";

const MINUTE_MS = 60_000;
const SECOND_MS = 1_000;

let keyring: z.infer<typeof keyringSchema> | null = null;
let lockTimeoutId: number | undefined;
let clipboardTimeoutId: number | undefined;

const forget = () => {
	keyring = null;
	window.clearTimeout(lockTimeoutId);
};

const lockNow = () => {
	forget();
	sendToPopup({ type: "locked" });
};

const clearClipboard = () => {
	const textarea = document.querySelector("textarea");

	if (!textarea) {
		throw new Error("Missing clipboard textarea in offscreen.html");
	}

	const handleCopy = (event: ClipboardEvent) => {
		event.clipboardData?.setData("text/plain", "");
		event.preventDefault();
	};

	document.addEventListener("copy", handleCopy, { once: true });
	textarea.value = " ";
	textarea.select();
	document.execCommand("copy");
	textarea.value = "";
};

listenToPopup((message) => {
	if (message.type === "request") {
		sendToPopup({ type: "keyring", keyring });

		return;
	}

	if (message.type === "forget") {
		forget();

		return;
	}

	if (message.type === "hold") {
		keyring = message.keyring;
		window.clearTimeout(lockTimeoutId);
		lockTimeoutId = window.setTimeout(
			lockNow,
			message.autoLockMinutes * MINUTE_MS,
		);

		return;
	}

	window.clearTimeout(clipboardTimeoutId);
	clipboardTimeoutId = window.setTimeout(
		clearClipboard,
		message.clearAfterSeconds * SECOND_MS,
	);
});
