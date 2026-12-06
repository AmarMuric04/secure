import { Skeleton } from "@/components/ui";

const SessionRowSkeleton: React.FC = () => {
	return (
		<div className="flex items-center gap-3.5 py-3.5">
			<Skeleton className="size-4 shrink-0 rounded" />

			<div className="min-w-0 flex-1">
				<div className="flex h-[1lh] items-center gap-2 text-sm">
					<Skeleton className="h-3.5 w-30" />
					<Skeleton className="h-5 w-18 rounded-full" />
				</div>
				<div className="flex h-[1lh] items-center text-[13px]">
					<Skeleton className="h-3 w-full max-w-72" />
				</div>
			</div>
		</div>
	);
};

export { SessionRowSkeleton };
