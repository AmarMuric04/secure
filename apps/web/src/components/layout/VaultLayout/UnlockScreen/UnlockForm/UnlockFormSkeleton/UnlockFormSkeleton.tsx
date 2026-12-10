import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";

const UnlockFormSkeleton: React.FC = () => {
	return (
		<PendingState
			label="Opening your vault"
			className="flex w-full flex-col"
		>
			<div className="flex h-5 items-center">
				<Skeleton className="h-3.5 w-24 rounded-full" />
			</div>
			<div className="mt-4 flex h-[2.035rem] items-center sm:h-[2.75rem]">
				<Skeleton className="h-8 w-64 max-w-full rounded-lg sm:h-10 sm:w-80" />
			</div>
			<div className="mt-4 flex h-6 items-center">
				<Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
			</div>
			<div className="mt-6 flex h-6 items-center gap-2.5">
				<Skeleton className="size-6 rounded-md" />
				<Skeleton className="h-3.5 w-44 rounded-full" />
			</div>

			<div className="mt-8 w-full">
				<Skeleton className="h-14.5 w-full rounded-[18px]" />
			</div>

			<div className="mt-3 h-10" />
		</PendingState>
	);
};

export { UnlockFormSkeleton };
