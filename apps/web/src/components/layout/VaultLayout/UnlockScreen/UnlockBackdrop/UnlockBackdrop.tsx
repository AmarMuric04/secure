import { cn } from "@/lib/utils";

const SIZE = 1_088;
const CENTER = SIZE / 2;
const RINGS = [
	{ radius: 150, count: 60, seconds: 180, isReversed: false, opacity: 0.09 },
	{ radius: 250, count: 90, seconds: 240, isReversed: true, opacity: 0.07 },
	{ radius: 370, count: 120, seconds: 300, isReversed: false, opacity: 0.05 },
];

const toTicks = ({ radius, count }: { radius: number; count: number }) =>
	Array.from({ length: count }, (_, index) => {
		const angle = (index * 2 * Math.PI) / count;
		const innerRadius = radius - (index % 5 === 0 ? 10 : 5);

		return {
			index,
			isMajor: index % 5 === 0,
			x1: CENTER + radius * Math.sin(angle),
			y1: CENTER - radius * Math.cos(angle),
			x2: CENTER + innerRadius * Math.sin(angle),
			y2: CENTER - innerRadius * Math.cos(angle),
		};
	});

const UnlockBackdrop: React.FC<{ isOpen: boolean }> = ({ isOpen }) => {
	return (
		<div
			aria-hidden="true"
			className="pointer-events-none absolute inset-x-0 top-0 h-[max(100%,100svh)] overflow-hidden"
		>
			<div className="absolute top-[calc(max(6rem,50svh-15rem)+4.125rem)] left-1/2 size-[68rem] -translate-1/2 mask-radial-from-35% mask-radial-to-70% mask-radial-closest-side">
				<svg
					viewBox={`0 0 ${SIZE} ${SIZE}`}
					className={cn(
						"size-full motion-safe:transition-[transform,opacity] motion-safe:duration-1000 motion-safe:ease-out-expo",
						isOpen &&
							"opacity-0 motion-safe:scale-115 motion-safe:rotate-45",
					)}
				>
					{RINGS.map((ring) => (
						<g
							key={ring.radius}
							opacity={ring.opacity}
							style={{
								transformOrigin: `${CENTER}px ${CENTER}px`,
								animationDuration: `${ring.seconds}s`,
								animationDirection: ring.isReversed
									? "reverse"
									: "normal",
							}}
							className="animate-backdrop-turn motion-reduce:animate-none"
						>
							{toTicks(ring).map((tick) => (
								<line
									key={tick.index}
									x1={tick.x1}
									y1={tick.y1}
									x2={tick.x2}
									y2={tick.y2}
									strokeWidth={tick.isMajor ? 1.6 : 1}
									strokeLinecap="round"
									className="stroke-foreground"
								/>
							))}
						</g>
					))}
				</svg>
			</div>
		</div>
	);
};

export { UnlockBackdrop };
