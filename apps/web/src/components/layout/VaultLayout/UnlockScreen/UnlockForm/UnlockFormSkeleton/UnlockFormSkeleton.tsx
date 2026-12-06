import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";

const UnlockFormSkeleton: React.FC = () => {
	return (
		<PendingState
			label="Opening your vault"
			className="flex w-full flex-col items-center"
		>
			<div className="flex h-[2.625rem] items-center sm:h-[3.15rem]">
				<Skeleton className="h-8 w-56 rounded-lg sm:h-9 sm:w-64" />
			</div>
			<div className="mt-4 flex h-6 items-center">
				<Skeleton className="h-3.5 w-72 max-w-full rounded-full" />
			</div>

			<div className="mt-6 flex w-full justify-center border-y border-foreground/15 py-3">
				<div className="flex h-5 items-center">
					<Skeleton className="h-3.5 w-56 rounded-full" />
				</div>
			</div>

			<div className="mt-7 w-full">
				<Skeleton className="h-14.5 w-full rounded-[18px]" />
			</div>

			<div className="mt-3 h-5" />
		</PendingState>
	);
};

export { UnlockFormSkeleton };
