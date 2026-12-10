import type { decryptVault } from "business-logic-secure";
import { useState } from "react";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui";
import { cn } from "@/lib/utils";

import { VaultEntryDetail } from "../../VaultEntryDetail";

const HomeEntrySheet: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number] | null;
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	onClose: () => void;
}> = ({ entry, categories, onClose }) => {
	const isOpen = entry !== null;

	const [wasOpen, setWasOpen] = useState(isOpen);
	const [isClosingHere, setIsClosingHere] = useState(false);

	if (isOpen !== wasOpen) {
		setWasOpen(isOpen);
		setIsClosingHere(isClosingHere && !isOpen);
	}

	const isClosedByHistory = !isOpen && !isClosingHere;

	const handleOpenChange = (isNowOpen: boolean) => {
		if (!isNowOpen) {
			setIsClosingHere(true);
			onClose();
		}
	};

	const handleInteractOutside = (event: Event) => {
		if (
			event.target instanceof Element &&
			event.target.closest('[data-slot="modal"]')
		) {
			event.preventDefault();
		}
	};

	const handleFocusOutside = (event: Event) => {
		event.preventDefault();
	};

	const handleEscapeKeyDown = (event: KeyboardEvent) => {
		if (document.querySelector('[data-slot="modal"]')) {
			event.preventDefault();
		}
	};

	return (
		<Sheet open={isOpen} modal={false} onOpenChange={handleOpenChange}>
			{entry && (
				<div
					aria-hidden="true"
					className="fixed inset-0 z-50 animate-in bg-black/50 duration-300 fade-in-0"
				/>
			)}
			<SheetContent
				side="right"
				className={cn(
					"w-full overflow-y-auto p-0 sm:max-w-xl",
					isClosedByHistory && "data-[state=closed]:animate-none!",
				)}
				onInteractOutside={handleInteractOutside}
				onFocusOutside={handleFocusOutside}
				onEscapeKeyDown={handleEscapeKeyDown}
			>
				<SheetTitle className="sr-only">
					{entry?.title ?? "Entry"}
				</SheetTitle>
				{entry && (
					<div className="pt-10">
						<VaultEntryDetail
							entry={entry}
							categories={categories}
						/>
					</div>
				)}
			</SheetContent>
		</Sheet>
	);
};

export { HomeEntrySheet };
