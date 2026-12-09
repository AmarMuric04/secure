import type { decryptVault } from "business-logic-secure";

import { DeleteFolderDialog } from "./DeleteFolderDialog";
import { RenameFolderModal } from "./RenameFolderModal";
import { TrashEntryDialog } from "./TrashEntryDialog";

const HomeDialogs: React.FC<{
	dialog:
		| {
				kind: "trash";
				entry: Awaited<
					ReturnType<typeof decryptVault>
				>["passwords"][number];
		  }
		| {
				kind: "rename" | "delete";
				category: Awaited<
					ReturnType<typeof decryptVault>
				>["categories"][number];
		  }
		| null;
	onClose: () => void;
}> = ({ dialog, onClose }) => {
	if (!dialog) {
		return null;
	}

	if (dialog.kind === "trash") {
		return <TrashEntryDialog entry={dialog.entry} onClose={onClose} />;
	}

	if (dialog.kind === "rename") {
		return (
			<RenameFolderModal category={dialog.category} onClose={onClose} />
		);
	}

	return <DeleteFolderDialog category={dialog.category} onClose={onClose} />;
};

export { HomeDialogs };
