import { Check, Circle } from "lucide-react";

import { cn } from "@/lib/utils";

const FieldChecklist: React.FC<{
	checks: { label: string; isMet: boolean }[];
	className?: string;
}> = ({ checks, className }) => {
	return (
		<ul
			className={cn(
				"flex flex-wrap gap-x-4 gap-y-1.5 text-xs",
				className,
			)}
		>
			{checks.map((check) => (
				<li
					key={check.label}
					className={cn(
						"flex items-center gap-1.5 transition-colors duration-200",
						check.isMet ? "text-foreground" : "text-subtle",
					)}
				>
					{check.isMet ? (
						<Check className="size-3.5 text-primary" />
					) : (
						<Circle className="size-3.5" />
					)}
					{check.label}
					<span className="sr-only">
						{check.isMet ? ", done" : ", not yet"}
					</span>
				</li>
			))}
		</ul>
	);
};

export { FieldChecklist };
