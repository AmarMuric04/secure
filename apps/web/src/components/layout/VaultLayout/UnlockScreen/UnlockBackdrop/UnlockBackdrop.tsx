import { cn } from "@/lib/utils";

const SIZE = 1_088;
const CENTER = SIZE / 2;
const RINGS = [
	{ radius: 150, count: 24, seconds: 180, isReversed: false, opacity: 0.06 },
	{ radius: 250, count: 36, seconds: 240, isReversed: true, opacity: 0.05 },
	{ radius: 370, count: 48, seconds: 300, isReversed: false, opacity: 0.04 },
];

const toTiles = ({ radius, count }: { radius: number; count: number }) =>
	Array.from({ length: count }, (_, index) => {
		const degrees = (index * 360) / count;
		const radians = (degrees * Math.PI) / 180;
		const size = index % 4 === 0 ? 12 : 8;

		return {
			index,
			size,
			degrees,
			x: CENTER + radius * Math.sin(radians),
			y: CENTER - radius * Math.cos(radians),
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
							{toTiles(ring).map((tile) => (
								<rect
									key={tile.index}
									x={tile.x - tile.size / 2}
									y={tile.y - tile.size / 2}
									width={tile.size}
									height={tile.size}
									rx={tile.size / 4}
									transform={`rotate(${tile.degrees} ${tile.x} ${tile.y})`}
									className="fill-foreground"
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
