import { useMemo } from "react";

import { useElementSize } from "@/lib/useElementSize";
import { cn } from "@/lib/utils";

const TILE_SIZE = 24;
const STEP = 31;
const GAP = STEP - TILE_SIZE;
const SHADES = [
	{ idle: "opacity-[0.05]", open: "opacity-55" },
	{ idle: "opacity-[0.08]", open: "opacity-75" },
	{ idle: "opacity-[0.12]", open: "opacity-95" },
];
const WAVE_STEP_MS = 22;
const GLINT_STEP_MS = 14;

const toShade = ({ column, row }: { column: number; row: number }) =>
	SHADES[(column * 7 + row * 13 + column * row) % SHADES.length];

const toOddCount = (length: number) => {
	const count = Math.max(1, Math.floor((length + GAP) / STEP));

	return count % 2 === 0 ? count - 1 : count;
};

const toTiles = ({ columns, rows }: { columns: number; rows: number }) => {
	const center = { column: (columns - 1) / 2, row: (rows - 1) / 2 };

	return Array.from({ length: columns * rows }, (_, index) => ({
		column: index % columns,
		row: Math.floor(index / columns),
	}))
		.filter(
			({ column, row }) => column !== center.column || row !== center.row,
		)
		.map(({ column, row }) => {
			const offsetX = column - center.column;
			const offsetY = row - center.row;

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
				$first.distance - $second.distance ||
				$first.angle - $second.angle,
		);
};

const UnlockMosaic: React.FC<{
	length: number;
	status: "idle" | "error" | "open";
	className?: string;
}> = ({ length, status, className }) => {
	const { ref, size } = useElementSize<HTMLDivElement>();

	const columns = toOddCount(size.width);
	const rows = toOddCount(size.height);
	const tiles = useMemo(() => toTiles({ columns, rows }), [columns, rows]);
	const centerX = ((columns - 1) / 2) * STEP + TILE_SIZE / 2;
	const centerY = ((rows - 1) / 2) * STEP + TILE_SIZE / 2;
	const isOpen = status === "open";
	const isComplete =
		!isOpen &&
		status !== "error" &&
		size.width > 0 &&
		length >= tiles.length;

	return (
		<div
			aria-hidden="true"
			className={cn("relative overflow-hidden bg-band", className)}
		>
			<div ref={ref} className="absolute inset-4 sm:inset-6 sm:bottom-14">
				<svg
					viewBox={`0 0 ${columns * STEP - GAP} ${rows * STEP - GAP}`}
					preserveAspectRatio="xMidYMid meet"
					className={cn(
						"size-full",
						status === "error" && "motion-safe:animate-shake",
					)}
				>
					{tiles.map((tile, order) => {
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
									!isOpen &&
										!isLaid &&
										"fill-band-foreground",
									!isOpen && !isLaid && tile.shade?.idle,
									isComplete && "motion-safe:animate-glint",
								)}
							/>
						);
					})}
					<rect
						x={centerX - 11}
						y={centerY - 11}
						width="22"
						height="22"
						rx="4"
						style={{ transformOrigin: `${centerX}px ${centerY}px` }}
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
			</div>

			<p
				key={isComplete ? "complete" : "sealed"}
				className="absolute bottom-5 left-6 font-mono text-[11px] tracking-wide text-band-muted motion-safe:animate-[hint-in_0.4s_var(--ease-out-quint)] max-sm:hidden"
			>
				{isComplete
					? "Every tile in place. That's a long password."
					: "AES-256-GCM · sealed on this device"}
			</p>
		</div>
	);
};

export { UnlockMosaic };
