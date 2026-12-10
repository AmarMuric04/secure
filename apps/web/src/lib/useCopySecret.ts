import { secure } from "business-logic-secure";

import { useToast } from "@/components/ui";

const ACTIVATION_EVENTS = ["pointerdown", "keydown"];

let hasCopiedSecret = false;
let clearTimeoutId: number | undefined;

const stopWaitingForActivation = () => {
	for (const eventName of ACTIVATION_EVENTS) {
		window.removeEventListener(eventName, clearCopiedSecret, true);
	}
};

const waitForActivation = () => {
	for (const eventName of ACTIVATION_EVENTS) {
		window.addEventListener(eventName, clearCopiedSecret, true);
	}
};

const clearCopiedSecret = () => {
	window.clearTimeout(clearTimeoutId);

	if (!hasCopiedSecret) {
		stopWaitingForActivation();

		return;
	}

	if (!navigator.userActivation.isActive) {
		waitForActivation();

		return;
	}

	stopWaitingForActivation();
	navigator.clipboard.writeText("").then(() => {
		hasCopiedSecret = false;
	}, waitForActivation);
};

const useCopySecret = () => {
	const { data: user } = secure.auth.useSession();
	const { addToast } = useToast();

	const clearAfterSeconds = user?.settings.clearClipboardSeconds ?? 30;

	return async ({ value, label }: { value: string; label: string }) => {
		try {
			await navigator.clipboard.writeText(value);
		} catch {
			addToast({
				type: "error",
				title: "Copy failed",
				message: "Your browser blocked clipboard access",
			});

			return false;
		}

		hasCopiedSecret = true;
		window.clearTimeout(clearTimeoutId);
		clearTimeoutId = window.setTimeout(
			clearCopiedSecret,
			clearAfterSeconds * 1_000,
		);

		addToast({
			type: "success",
			title: "Copied",
			message: `${label} copied. It's cleared after ${clearAfterSeconds}s, the next time you click or type in Tessera.`,
		});

		return true;
	};
};

export { clearCopiedSecret, useCopySecret };
