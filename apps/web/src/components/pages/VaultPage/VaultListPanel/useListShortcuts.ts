import { useNavigate } from "@tanstack/react-router";
import type { decryptVault } from "business-logic-secure";
import { useEffect } from "react";

const TYPING_SELECTOR = "input, textarea, select, [contenteditable='true']";
const LAYER_SELECTOR = "[role='dialog'], [role='menu']";
const ARROW_STEPS: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

const useListShortcuts = ({
	entries,
	selectedId,
	isEnabled,
	isSelecting,
	searchRef,
	onStopSelecting,
}: {
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	selectedId: string | null;
	isEnabled: boolean;
	isSelecting: boolean;
	searchRef: React.RefObject<HTMLInputElement | null>;
	onStopSelecting: () => void;
}) => {
	const navigate = useNavigate();

	useEffect(() => {
		if (!isEnabled) {
			return;
		}

		const handleKeyDown = (event: KeyboardEvent) => {
			if (isSelecting) {
				const isInLayer =
					event.target instanceof Element &&
					!!event.target.closest(LAYER_SELECTOR);

				if (event.key === "Escape" && !isInLayer) {
					onStopSelecting();
				}

				return;
			}

			const isTyping =
				event.target instanceof Element &&
				event.target.matches(TYPING_SELECTOR);

			if (event.key === "/" && !isTyping) {
				event.preventDefault();
				searchRef.current?.focus();

				return;
			}

			const step = ARROW_STEPS[event.key];

			if (!step || (isTyping && event.target !== searchRef.current)) {
				return;
			}

			const currentIndex = entries.findIndex(
				(entry) => entry.id === selectedId,
			);
			const nextEntry =
				entries[
					Math.min(
						entries.length - 1,
						Math.max(0, currentIndex + step),
					)
				];

			if (!nextEntry) {
				return;
			}

			event.preventDefault();
			void navigate({
				to: "/vault",
				search: (previous) => ({ ...previous, entry: nextEntry.id }),
			});
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [entries, selectedId, isEnabled, isSelecting]);
};

export { useListShortcuts };
