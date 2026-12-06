import { cn } from "@/lib/utils";

const PendingState: React.FC<{
	label: string;
	className?: string;
	children: React.ReactNode;
}> = ({ label, className, children }) => {
	return (
		<div role="status" className={cn("animate-pending", className)}>
			<span className="sr-only">{label}</span>
			{children}
		</div>
	);
};

export { PendingState };
