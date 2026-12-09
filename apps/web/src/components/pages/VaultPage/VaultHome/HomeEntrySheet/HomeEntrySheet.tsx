import type { decryptVault } from "business-logic-secure";

import { Sheet, SheetContent, SheetTitle } from "@/components/ui";

import { VaultEntryDetail } from "../../VaultEntryDetail";

const HomeEntrySheet: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number] | null;
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	onClose: () => void;
}> = ({ entry, categories, onClose }) => {
	const handleOpenChange = (isOpen: boolean) => {
		if (!isOpen) {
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

	const handleEscapeKeyDown = (event: KeyboardEvent) => {
		if (document.querySelector('[data-slot="modal"]')) {
			event.preventDefault();
		}
	};

	return (
		<Sheet
			open={entry !== null}
			modal={false}
			onOpenChange={handleOpenChange}
		>
			{entry && (
				<div
					aria-hidden="true"
					className="fixed inset-0 z-50 animate-in bg-black/50 duration-300 fade-in-0"
				/>
			)}
			<SheetContent
				side="right"
				className="w-full overflow-y-auto p-0 sm:max-w-xl"
				onInteractOutside={handleInteractOutside}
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
