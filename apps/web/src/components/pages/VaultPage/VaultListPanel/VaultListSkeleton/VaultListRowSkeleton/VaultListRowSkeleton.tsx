import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const VaultListRowSkeleton: React.FC<{
	titleClassName: string;
	subtitleClassName: string;
}> = ({ titleClassName, subtitleClassName }) => {
	return (
		<div className="flex items-center gap-3 px-2.5 py-2">
			<Skeleton className="size-9 shrink-0 rounded-[11px]" />
			<div className="min-w-0 flex-1">
				<div className="flex h-6 items-center">
					<Skeleton
						className={cn("h-3.5 rounded-sm", titleClassName)}
					/>
				</div>
				<div className="flex h-[19.5px] items-center">
					<Skeleton
						className={cn("h-2.5 rounded-sm", subtitleClassName)}
					/>
				</div>
			</div>
		</div>
	);
};

export { VaultListRowSkeleton };
