import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";

const TILE_COUNT = 24;

const VaultHomeSkeleton: React.FC = () => {
	return (
		<PendingState label="Loading your vault">
			<div className="grid grid-cols-4 gap-x-3 gap-y-6 px-4 pt-2 sm:grid-cols-6 sm:px-6 lg:grid-cols-8">
				{Array.from({ length: TILE_COUNT }, (_, index) => (
					<div
						key={index}
						className="flex flex-col items-center gap-1.5"
					>
						<Skeleton className="size-15 rounded-[17px]" />
						<Skeleton className="h-3 w-12 rounded" />
					</div>
				))}
			</div>
		</PendingState>
	);
};

export { VaultHomeSkeleton };
