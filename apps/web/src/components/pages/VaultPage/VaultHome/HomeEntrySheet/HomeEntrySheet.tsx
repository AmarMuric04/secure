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

	return (
		<Sheet open={entry !== null} onOpenChange={handleOpenChange}>
			<SheetContent
				side="right"
				className="w-full overflow-y-auto p-0 sm:max-w-xl"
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
