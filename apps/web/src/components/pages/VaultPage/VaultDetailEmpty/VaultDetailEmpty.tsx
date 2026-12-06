import { Lock } from "lucide-react";

import { VaultEntryDetailSkeleton } from "../VaultEntryDetailSkeleton";

const VaultDetailEmpty: React.FC<{ isEntryPending: boolean }> = ({
	isEntryPending,
}) => {
	if (isEntryPending) {
		return <VaultEntryDetailSkeleton />;
	}

	return (
		<div className="grid flex-1 place-items-center p-6 text-center text-subtle">
			<div>
				<Lock className="mx-auto mb-3 size-5" />
				Select an item to see its details
			</div>
		</div>
	);
};

export { VaultDetailEmpty };
