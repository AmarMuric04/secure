import { cn } from "@/lib/utils";

const SIZES = {
	sm: "size-7",
	lg: "size-12",
};

const TILE_SIZE = 24;
const TILE_GAP = 7;
const TILE_START = 50 - (TILE_SIZE * 1.5 + TILE_GAP);
const OUTER_TILES = [0, 1, 2, 3, 5, 6, 7, 8].map((index) => ({
	x: TILE_START + (index % 3) * (TILE_SIZE + TILE_GAP),
	y: TILE_START + Math.floor(index / 3) * (TILE_SIZE + TILE_GAP),
}));

const VaultMark: React.FC<{ size: keyof typeof SIZES; className?: string }> = ({
	size,
	className,
}) => {
	return (
		<svg
			viewBox="7 7 86 86"
			fill="currentColor"
			aria-hidden="true"
			className={cn("shrink-0 text-foreground", SIZES[size], className)}
		>
			{OUTER_TILES.map(({ x, y }) => (
				<rect
					key={`${x}-${y}`}
					x={x}
					y={y}
					width={TILE_SIZE}
					height={TILE_SIZE}
					rx="5"
					opacity="0.5"
				/>
			))}
			<rect
				x="39"
				y="39"
				width="22"
				height="22"
				rx="4"
				transform="rotate(45 50 50)"
			/>
		</svg>
	);
};

export { VaultMark };
