import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const ROW_KEYS = [0, 1, 2, 3];
const TITLE_WIDTHS = ["w-28", "w-36", "w-24", "w-32"];
const DETAIL_WIDTHS = ["w-56", "w-48", "w-60", "w-44"];

const SecuritySkeleton: React.FC = () => {
	return (
		<PendingState label="Loading security issues">
			{ROW_KEYS.map((key) => (
				<div
					key={key}
					className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
				>
					<div className="flex min-w-0 flex-1 items-center gap-3.5">
						<Skeleton className="size-9 shrink-0 rounded-[11px]" />
						<div className="min-w-0 flex-1">
							<div className="flex h-5 items-center">
								<Skeleton
									className={cn("h-3.5", TITLE_WIDTHS[key])}
								/>
							</div>
							<div className="flex h-[19.5px] items-center">
								<Skeleton
									className={cn(
										"h-3 max-w-full",
										DETAIL_WIDTHS[key],
									)}
								/>
							</div>
						</div>
					</div>

					<Skeleton className="hidden h-5.5 w-14 shrink-0 rounded-full sm:block" />

					<Skeleton className="h-8 w-16 shrink-0 rounded-lg" />
				</div>
			))}
		</PendingState>
	);
};

export { SecuritySkeleton };
