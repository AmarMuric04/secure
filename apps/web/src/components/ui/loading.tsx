import { cn } from "@/lib/utils";

const SPINNER_TICKS = Array.from({ length: 8 }, (_, index) => index);

interface SpinnerProps {
	size?: "sm" | "md" | "lg";
	className?: string;
}

export function Spinner({ size = "sm", className }: SpinnerProps) {
	const sizes = {
		sm: "size-4",
		md: "size-5",
		lg: "size-6",
	};

	return (
		<svg
			data-slot="spinner"
			viewBox="0 0 16 16"
			fill="none"
			stroke="currentColor"
			strokeWidth={1.75}
			strokeLinecap="round"
			aria-hidden="true"
			className={cn("shrink-0", sizes[size], className)}
		>
			{SPINNER_TICKS.map((index) => (
				<line
					key={index}
					x1="8"
					y1="1.75"
					x2="8"
					y2="4.5"
					transform={`rotate(${index * 45} 8 8)`}
					opacity={0.16 + (0.84 * index) / SPINNER_TICKS.length}
					className="motion-safe:animate-spinner-tick"
					style={{
						animationDelay: `${(index / SPINNER_TICKS.length - 1) * 0.8}s`,
					}}
				/>
			))}
		</svg>
	);
}

interface EmptyStateProps {
	icon?: React.ReactNode;
	title: string;
	description?: string;
	action?: React.ReactNode;
	className?: string;
}

export function EmptyState({
	icon,
	title,
	description,
	action,
	className,
}: EmptyStateProps) {
	return (
		<div
			className={cn(
				"flex flex-col items-center justify-center px-4 py-16 text-center",
				className,
			)}
		>
			{icon && (
				<div className="mb-4 text-subtle [&_svg]:size-5">
					{icon}
				</div>
			)}
			<h3 className="mb-1.5 text-xl font-medium tracking-[-0.02em] text-foreground">
				{title}
			</h3>
			{description && (
				<p className="mb-5 max-w-sm text-sm text-muted-foreground">
					{description}
				</p>
			)}
			{action}
		</div>
	);
}
