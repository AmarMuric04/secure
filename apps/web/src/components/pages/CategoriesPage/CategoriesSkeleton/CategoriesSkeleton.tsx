import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const ROW_KEYS = [0, 1, 2, 3, 4, 5];
const NAME_WIDTHS = ["w-20", "w-14", "w-12", "w-28", "w-20", "w-16"];

const CategoriesSkeleton: React.FC = () => {
	return (
		<PendingState
			label="Loading categories"
			className="divide-y divide-border border-y border-t-foreground/15 border-b-border"
		>
			{ROW_KEYS.map((key) => (
				<div key={key} className="flex items-center gap-4 py-4">
					<Skeleton className="size-9 shrink-0 rounded-[11px]" />

					<div className="min-w-0 flex-1">
						<div className="flex h-6 items-center">
							<Skeleton className={cn("h-4", NAME_WIDTHS[key])} />
						</div>
						<div className="flex h-[19.5px] items-center">
							<Skeleton className="h-3 w-44" />
						</div>
					</div>

					<Skeleton className="h-3.5 w-2.5 shrink-0" />

					<div className="size-8 shrink-0" />
				</div>
			))}
		</PendingState>
	);
};

export { CategoriesSkeleton };
