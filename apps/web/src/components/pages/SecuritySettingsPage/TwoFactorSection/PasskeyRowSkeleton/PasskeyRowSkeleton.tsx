import { Skeleton } from "@/components/ui";

const PasskeyRowSkeleton: React.FC = () => {
	return (
		<div className="flex items-center gap-3.5 py-3.5 pl-7.5">
			<div className="min-w-0 flex-1">
				<div className="flex h-[1lh] items-center text-sm">
					<Skeleton className="h-3.5 w-28" />
				</div>
				<div className="flex h-[1lh] items-center text-[13px]">
					<Skeleton className="h-3 w-full max-w-56" />
				</div>
			</div>

			<Skeleton className="h-8 w-[74px] rounded-md" />
		</div>
	);
};

export { PasskeyRowSkeleton };
