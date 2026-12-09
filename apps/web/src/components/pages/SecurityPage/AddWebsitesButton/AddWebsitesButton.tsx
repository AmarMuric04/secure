import { type decryptVault, listMissingWebsites } from "business-logic-secure";
import { Globe } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui";

import { AddWebsitesModal } from "./AddWebsitesModal";

const AddWebsitesButton: React.FC<{
	passwords: Awaited<ReturnType<typeof decryptVault>>["passwords"];
}> = ({ passwords }) => {
	const [isOpen, setIsOpen] = useState(false);

	const missing = listMissingWebsites(passwords);

	if (missing.length === 0 && !isOpen) {
		return null;
	}

	return (
		<>
			<Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
				<Globe />
				Add websites ({missing.length})
			</Button>

			<AddWebsitesModal
				isOpen={isOpen}
				missing={missing}
				onClose={() => setIsOpen(false)}
			/>
		</>
	);
};

export { AddWebsitesButton };
