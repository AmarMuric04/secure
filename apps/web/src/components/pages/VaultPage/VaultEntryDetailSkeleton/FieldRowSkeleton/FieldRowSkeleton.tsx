import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const FieldRowSkeleton: React.FC<{
	labelClassName: string;
	valueClassName: string;
	hasStrength?: boolean;
}> = ({ labelClassName, valueClassName, hasStrength = false }) => {
	return (
		<div className="flex min-h-15.5 items-center gap-3 py-3 pr-2.5 pl-4 not-first:border-t">
			<div className="min-w-0 flex-1">
				<div className="mb-0.5 flex h-4 items-center">
					<Skeleton
						className={cn("h-2.5 rounded-sm", labelClassName)}
					/>
				</div>
				<div className="flex h-[22.5px] items-center">
					<Skeleton
						className={cn("h-3.5 rounded-sm", valueClassName)}
					/>
				</div>
				{hasStrength && (
					<div className="mt-1.5 flex h-4 items-center">
						<Skeleton className="h-1 w-[112px] rounded-full" />
					</div>
				)}
			</div>
		</div>
	);
};

export { FieldRowSkeleton };
