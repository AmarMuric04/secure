import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const ROW_KEYS = [0, 1, 2];
const TITLE_WIDTHS = ["w-28", "w-36", "w-24"];
const DETAIL_WIDTHS = ["w-48", "w-40", "w-52"];

const TrashSkeleton: React.FC = () => {
	return (
		<PendingState label="Loading trash">
			<div className="flex items-center gap-3">
				<div className="flex w-8 shrink-0 flex-col items-center self-stretch">
					<span className="w-px flex-1" />
					<Skeleton className="my-1 size-2 rounded-full" />
					<span className="w-px flex-1 bg-border" />
				</div>
				<div className="box-content flex h-[19.5px] items-center py-3">
					<Skeleton className="h-3 w-20" />
				</div>
			</div>

			{ROW_KEYS.map((key) => (
				<div key={key} className="flex gap-3">
					<div className="flex w-8 shrink-0 flex-col items-center">
						<span className="h-2.5 w-px bg-border" />
						<div className="grid size-8 place-items-center">
							<Skeleton className="size-7 rounded-full" />
						</div>
						<span
							className={cn(
								"w-px flex-1",
								key < ROW_KEYS.length - 1 && "bg-border",
							)}
						/>
					</div>

					<div className="my-1 flex min-w-0 flex-1 items-center gap-3 px-3 py-2">
						<Skeleton className="size-9 shrink-0 rounded-[11px]" />

						<div className="min-w-0 flex-1">
							<div className="flex h-5 items-center">
								<Skeleton
									className={cn("h-3.5", TITLE_WIDTHS[key])}
								/>
							</div>
							<div className="flex h-[19.5px] items-center">
								<Skeleton
									className={cn("h-3", DETAIL_WIDTHS[key])}
								/>
							</div>
						</div>

						<div className="hidden shrink-0 flex-col items-end md:flex">
							<div className="flex h-4 items-center">
								<Skeleton className="h-2.5 w-14" />
							</div>
							<div className="flex h-4 items-center">
								<Skeleton className="h-2.5 w-16" />
							</div>
						</div>

						<div className="h-8 w-32 shrink-0" />
					</div>
				</div>
			))}
		</PendingState>
	);
};

export { TrashSkeleton };
