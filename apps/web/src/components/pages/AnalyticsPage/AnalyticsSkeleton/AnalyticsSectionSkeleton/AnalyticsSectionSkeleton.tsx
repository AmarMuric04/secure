import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const AnalyticsSectionSkeleton: React.FC<{
	titleWidth: string;
	descriptionWidth: string;
	children: React.ReactNode;
}> = ({ titleWidth, descriptionWidth, children }) => {
	return (
		<div className="rounded-xl p-5 ring-1 ring-border sm:p-6">
			<div className="flex h-7 items-center">
				<Skeleton className={cn("h-4.5", titleWidth)} />
			</div>
			<div className="mt-0.5 flex h-[19.5px] items-center">
				<Skeleton className={cn("h-3", descriptionWidth)} />
			</div>
			<div className="mt-5">{children}</div>
		</div>
	);
};

export { AnalyticsSectionSkeleton };
