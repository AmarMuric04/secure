import { cn } from "@/lib/utils";

const RADIUS = 10.5;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const PrivateTimerRing: React.FC<{
	elapsedShare: number;
	className?: string;
	children: React.ReactNode;
}> = ({ elapsedShare, className, children }) => {
	return (
		<span
			className={cn(
				"relative grid size-6 shrink-0 place-items-center",
				className,
			)}
		>
			<svg
				aria-hidden
				viewBox="0 0 24 24"
				className="absolute inset-0 size-full -rotate-90"
			>
				<circle
					cx="12"
					cy="12"
					r={RADIUS}
					fill="none"
					strokeWidth="2"
					className="stroke-border"
				/>
				<circle
					cx="12"
					cy="12"
					r={RADIUS}
					fill="none"
					strokeWidth="2"
					strokeLinecap="round"
					strokeDasharray={CIRCUMFERENCE}
					strokeDashoffset={CIRCUMFERENCE * (1 - elapsedShare)}
					className="stroke-foreground transition-[stroke-dashoffset] duration-1000 ease-linear motion-reduce:transition-none"
				/>
			</svg>
			{children}
		</span>
	);
};

export { PrivateTimerRing };
