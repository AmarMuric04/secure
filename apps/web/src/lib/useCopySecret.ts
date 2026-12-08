import { secure } from "business-logic-secure";

import { useToast } from "@/components/ui";

let hasCopiedSecret = false;
let clearTimeoutId: number | undefined;

const waitForFocus = () => {
	window.addEventListener("focus", clearCopiedSecret, { once: true });
};

const clearCopiedSecret = () => {
	window.clearTimeout(clearTimeoutId);

	if (!hasCopiedSecret) {
		return;
	}

	if (!document.hasFocus()) {
		waitForFocus();

		return;
	}

	navigator.clipboard.writeText("").then(() => {
		hasCopiedSecret = false;
	}, waitForFocus);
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
			message: `${label} copied. The clipboard clears in ${clearAfterSeconds}s, or when you come back to this tab.`,
		});

		return true;
	};
};

export { clearCopiedSecret, useCopySecret };
