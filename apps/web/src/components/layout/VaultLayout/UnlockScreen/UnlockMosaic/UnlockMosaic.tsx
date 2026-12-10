import { cn } from "@/lib/utils";

const COLUMNS = 17;
const ROWS = 21;
const TILE_SIZE = 24;
const STEP = 31;
const CENTER = { column: 8, row: 10 };
const SHADES = [
	{ idle: "opacity-[0.05]", open: "opacity-55" },
	{ idle: "opacity-[0.08]", open: "opacity-75" },
	{ idle: "opacity-[0.12]", open: "opacity-95" },
];
const WAVE_STEP_MS = 22;
const GLINT_STEP_MS = 14;

const toShade = ({ column, row }: { column: number; row: number }) =>
	SHADES[(column * 7 + row * 13 + column * row) % SHADES.length];

const TILES = Array.from({ length: COLUMNS * ROWS }, (_, index) => ({
	column: index % COLUMNS,
	row: Math.floor(index / COLUMNS),
}))
	.filter(({ column, row }) => column !== CENTER.column || row !== CENTER.row)
	.map(({ column, row }) => {
		const offsetX = column - CENTER.column;
		const offsetY = row - CENTER.row;

		return {
			key: `${column}-${row}`,
			x: column * STEP,
			y: row * STEP,
			shade: toShade({ column, row }),
			diagonal: column + row,
			distance: Math.hypot(offsetX, offsetY),
			angle: Math.atan2(offsetY, offsetX),
		};
	})
	.sort(
		($first, $second) =>
			$first.distance - $second.distance || $first.angle - $second.angle,
	);

const CENTER_X = CENTER.column * STEP + TILE_SIZE / 2;
const CENTER_Y = CENTER.row * STEP + TILE_SIZE / 2;

const UnlockMosaic: React.FC<{
	length: number;
	status: "idle" | "error" | "open";
	className?: string;
}> = ({ length, status, className }) => {
	const isOpen = status === "open";
	const isComplete = !isOpen && status !== "error" && length >= TILES.length;

	return (
		<div
			aria-hidden="true"
			className={cn("relative overflow-hidden bg-band", className)}
		>
			<svg
				viewBox={`0 0 ${COLUMNS * STEP - (STEP - TILE_SIZE)} ${ROWS * STEP - (STEP - TILE_SIZE)}`}
				preserveAspectRatio="xMidYMid slice"
				className={cn(
					"absolute inset-0 size-full",
					status === "error" && "motion-safe:animate-shake",
				)}
			>
				{TILES.map((tile, order) => {
					const isLaid = !isOpen && order < length;

					return (
						<rect
							key={tile.key}
							x={tile.x}
							y={tile.y}
							width={TILE_SIZE}
							height={TILE_SIZE}
							rx="5"
							style={{
								transitionDelay: isOpen
									? `${Math.round(tile.distance * WAVE_STEP_MS)}ms`
									: "0ms",
								animationDelay: `${tile.diagonal * GLINT_STEP_MS}ms`,
							}}
							className={cn(
								"motion-safe:transition-[fill,opacity] motion-safe:duration-300 motion-safe:ease-out-quint",
								isOpen && "fill-band-accent",
								isOpen && tile.shade?.open,
								isLaid &&
									status === "error" &&
									"fill-band-danger",
								isLaid &&
									status !== "error" &&
									"fill-band-accent",
								!isOpen && !isLaid && "fill-band-foreground",
								!isOpen && !isLaid && tile.shade?.idle,
								isComplete && "motion-safe:animate-glint",
							)}
						/>
					);
				})}
				<rect
					x={CENTER_X - 11}
					y={CENTER_Y - 11}
					width="22"
					height="22"
					rx="4"
					style={{ transformOrigin: `${CENTER_X}px ${CENTER_Y}px` }}
					className={cn(
						"motion-safe:transition-[transform,fill] motion-safe:duration-700 motion-safe:ease-out-expo",
						isOpen &&
							"scale-[1.0909] rotate-0 fill-band-foreground",
						!isOpen && "fill-band-accent",
						!isOpen &&
							(isComplete ? "rotate-[405deg]" : "rotate-45"),
					)}
				/>
			</svg>

			<div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-band to-transparent" />

			<p
				key={isComplete ? "complete" : "sealed"}
				className="absolute bottom-6 left-7 font-mono text-[11px] tracking-wide text-band-muted motion-safe:animate-[hint-in_0.4s_var(--ease-out-quint)] max-sm:hidden"
			>
				{isComplete
					? "Every tile in place. That's a long password."
					: "AES-256-GCM · sealed on this device"}
			</p>
		</div>
	);
};

export { UnlockMosaic };
