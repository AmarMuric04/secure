import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";

import { FieldRowSkeleton } from "./FieldRowSkeleton";

const GROUP_CLASS_NAME = "mb-4 rounded-xl ring-1 ring-border";

const VaultEntryDetailSkeleton: React.FC = () => {
	return (
		<PendingState
			label="Loading item"
			className="mx-auto w-full max-w-160 px-4 pt-5 pb-10 sm:px-8 md:pt-2"
		>
			<div className="mb-3 size-9 md:hidden" />

			<div className="mb-7 flex items-center gap-4">
				<Skeleton className="size-15 shrink-0 rounded-[17px]" />

				<div className="min-w-0 flex-1">
					<div className="flex h-[2.0125rem] items-center">
						<Skeleton className="h-6 w-44 rounded-md" />
					</div>
					<div className="mt-0.5 flex h-[19.5px] items-center">
						<Skeleton className="h-2.5 w-28 rounded-sm" />
					</div>
				</div>
			</div>

			<div className={GROUP_CLASS_NAME}>
				<FieldRowSkeleton labelClassName="w-14" valueClassName="w-40" />
				<FieldRowSkeleton
					labelClassName="w-14"
					valueClassName="w-36"
					hasStrength
				/>
			</div>

			<div className={GROUP_CLASS_NAME}>
				<FieldRowSkeleton labelClassName="w-12" valueClassName="w-48" />
			</div>
		</PendingState>
	);
};

export { VaultEntryDetailSkeleton };
