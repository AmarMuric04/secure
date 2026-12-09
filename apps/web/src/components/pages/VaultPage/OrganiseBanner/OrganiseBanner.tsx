import { type decryptVault, suggestCategories } from "business-logic-secure";
import { FolderInput, X } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui";

import { OrganiseModal } from "./OrganiseModal";

const OrganiseBanner: React.FC<{
	vault: Awaited<ReturnType<typeof decryptVault>>;
}> = ({ vault }) => {
	const [isDismissed, setIsDismissed] = useState(false);
	const [isOpen, setIsOpen] = useState(false);

	const { groups } = useMemo(
		() =>
			suggestCategories({
				entries: vault.passwords,
				categories: vault.categories,
			}),
		[vault.passwords, vault.categories],
	);
	const count = groups.reduce(
		(total, group) => total + group.entries.length,
		0,
	);

	if (count === 0 || isDismissed) {
		return null;
	}

	return (
		<>
			<div className="mx-2 mb-2 flex animate-reveal items-center gap-3 rounded-xl bg-muted p-3 text-[13px]">
				<FolderInput className="size-4 shrink-0 text-subtle" />
				<p className="min-w-0 flex-1">
					<span className="font-medium">
						{count === 1 ? "1 entry" : `${count} entries`}
					</span>{" "}
					<span className="text-subtle">
						could go into a category
					</span>
				</p>
				<Button
					size="sm"
					variant="outline"
					onClick={() => setIsOpen(true)}
				>
					Organise
				</Button>
				<button
					type="button"
					aria-label="Hide for now"
					onClick={() => setIsDismissed(true)}
					className="grid size-7 place-items-center rounded-md text-subtle transition-colors hover:bg-accent hover:text-foreground"
				>
					<X className="size-3.5" />
				</button>
			</div>

			{isOpen && (
				<OrganiseModal
					groups={groups}
					onClose={() => setIsOpen(false)}
				/>
			)}
		</>
	);
};

export { OrganiseBanner };
