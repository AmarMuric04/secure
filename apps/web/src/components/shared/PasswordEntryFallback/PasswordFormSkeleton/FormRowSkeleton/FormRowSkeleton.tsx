import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/utils";

const FormRowSkeleton: React.FC<{
	labelClassName: string;
	valueClassName: string;
	heightClassName: string;
	isTop?: boolean;
}> = ({ labelClassName, valueClassName, heightClassName, isTop = false }) => {
	return (
		<div className="grid border-b border-border py-1.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
			<div
				className={cn(
					"box-content flex h-[19.5px] items-center pt-2 sm:pt-0",
					isTop ? "sm:pt-2.5" : "sm:self-center",
				)}
			>
				<Skeleton className={cn("h-2.5 rounded-sm", labelClassName)} />
			</div>
			<div className={cn("min-w-0", heightClassName)}>
				<div className="flex h-full max-h-10 items-center">
					<Skeleton
						className={cn("h-3.5 rounded-sm", valueClassName)}
					/>
				</div>
			</div>
		</div>
	);
};

export { FormRowSkeleton };
