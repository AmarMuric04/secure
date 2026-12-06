import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

import { AnalyticsSectionSkeleton } from "./AnalyticsSectionSkeleton";

const STAT_KEYS = [0, 1, 2];
const LEGEND_WIDTHS = ["w-16", "w-10", "w-9", "w-11", "w-12"];
const CHECK_WIDTHS = ["w-32", "w-20", "w-36", "w-28", "w-24"];
const CATEGORY_RATIOS = ["w-[85%]", "w-[70%]", "w-[50%]", "w-[35%]", "w-[25%]"];
const ATTENTION_KEYS = [0, 1, 2, 3, 4];

const AnalyticsSkeleton: React.FC = () => {
	return (
		<PendingState label="Loading analytics" className="space-y-3">
			<div className="grid gap-6 lg:grid-cols-[1.2fr_2fr]">
				<div className="rounded-xl p-5 ring-1 ring-border sm:p-6">
					<div className="flex h-[19.5px] items-center">
						<Skeleton className="h-3 w-24" />
					</div>
					<div className="mt-1 flex h-12 items-center">
						<Skeleton className="h-10 w-28 rounded-lg" />
					</div>
					<div className="mt-1 flex h-5 items-center">
						<Skeleton className="h-3.5 w-20" />
					</div>
					<Skeleton className="mt-4 h-1.5 rounded-full" />
				</div>

				<div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-3 lg:self-end">
					{STAT_KEYS.map((key) => (
						<div
							key={key}
							className="border-t border-foreground/15 pt-4 sm:pt-5"
						>
							<div className="flex h-[19.5px] items-center">
								<Skeleton className="h-3 w-20" />
							</div>
							<div className="mt-1 flex h-9 items-center">
								<Skeleton className="h-7 w-10 rounded-lg" />
							</div>
							<div className="mt-0.5 flex h-4 items-center">
								<Skeleton className="h-2.5 w-28" />
							</div>
						</div>
					))}
				</div>
			</div>

			<div className="grid gap-3 lg:grid-cols-2">
				<AnalyticsSectionSkeleton
					titleWidth="w-40"
					descriptionWidth="w-56"
				>
					<Skeleton className="h-7 rounded-[4px]" />
					<div className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-3">
						{LEGEND_WIDTHS.map((width) => (
							<div
								key={width}
								className="flex h-5 items-center gap-2"
							>
								<Skeleton className="size-2.5 rounded-[3px]" />
								<Skeleton className={cn("h-3", width)} />
							</div>
						))}
					</div>
				</AnalyticsSectionSkeleton>

				<AnalyticsSectionSkeleton
					titleWidth="w-28"
					descriptionWidth="w-72"
				>
					<div className="space-y-4">
						{CHECK_WIDTHS.map((width) => (
							<div key={width}>
								<div className="mb-1.5 flex h-5 items-center">
									<Skeleton className={cn("h-3.5", width)} />
								</div>
								<Skeleton className="h-1.5 rounded-full" />
							</div>
						))}
					</div>
				</AnalyticsSectionSkeleton>
			</div>

			<div className="grid gap-3 lg:grid-cols-2">
				<AnalyticsSectionSkeleton
					titleWidth="w-32"
					descriptionWidth="w-40"
				>
					<div className="space-y-3">
						{CATEGORY_RATIOS.map((ratio) => (
							<div
								key={ratio}
								className="grid grid-cols-[minmax(0,7.5rem)_1fr] items-center gap-3 sm:grid-cols-[minmax(0,10rem)_1fr]"
							>
								<Skeleton className="h-3.5 w-20" />
								<Skeleton
									className={cn(
										"h-5 rounded-l-none rounded-r-[4px]",
										ratio,
									)}
								/>
							</div>
						))}
					</div>
				</AnalyticsSectionSkeleton>

				<AnalyticsSectionSkeleton
					titleWidth="w-36"
					descriptionWidth="w-52"
				>
					<div className="-mx-2">
						{ATTENTION_KEYS.map((key) => (
							<div
								key={key}
								className="flex items-center gap-3 px-2 py-2.5"
							>
								<Skeleton className="size-4.5 shrink-0 rounded-full" />
								<div className="min-w-0 flex-1">
									<div className="flex h-5 items-center">
										<Skeleton className="h-3.5 w-24" />
									</div>
									<div className="flex h-4 items-center">
										<Skeleton className="h-2.5 w-44" />
									</div>
								</div>
								<Skeleton className="h-5 w-4" />
								<div className="size-4 shrink-0" />
							</div>
						))}
					</div>
				</AnalyticsSectionSkeleton>
			</div>
		</PendingState>
	);
};

export { AnalyticsSkeleton };
