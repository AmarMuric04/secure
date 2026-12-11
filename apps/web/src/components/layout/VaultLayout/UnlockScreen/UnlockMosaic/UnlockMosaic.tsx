import { useMemo } from "react";

import { useElementSize } from "@/lib/useElementSize";
import { cn } from "@/lib/utils";

const STEP = 31;
const GAP = 7;
const DIAMOND_SCALE = 22 / 24;
const SHADES = [
	{ idle: "opacity-[0.05]", open: "opacity-55" },
	{ idle: "opacity-[0.08]", open: "opacity-75" },
	{ idle: "opacity-[0.12]", open: "opacity-95" },
];
const WAVE_STEP_MS = 22;
const GLINT_STEP_MS = 14;

const toShade = ({ column, row }: { column: number; row: number }) =>
	SHADES[(column * 7 + row * 13 + column * row) % SHADES.length];

const toOddCount = (length: number) =>
	Math.max(1, 2 * Math.round(((length + GAP) / STEP - 1) / 2) + 1);

const toPositions = ({
	count,
	length,
	tileSize,
}: {
	count: number;
	length: number;
	tileSize: number;
}) => {
	if (count === 1) {
		return [(length - tileSize) / 2];
	}

	const step = (length - tileSize) / (count - 1);

	return Array.from({ length: count }, (_, index) => index * step);
};

const toGrid = ({ width, height }: { width: number; height: number }) => {
	const columns = toOddCount(width);
	const rows = toOddCount(height);
	const tileSize =
		Math.min((width + GAP) / columns, (height + GAP) / rows) - GAP;
	const xs = toPositions({ count: columns, length: width, tileSize });
	const ys = toPositions({ count: rows, length: height, tileSize });
	const center = { column: (columns - 1) / 2, row: (rows - 1) / 2 };

	const tiles = xs
		.flatMap(($x, $column) =>
			ys.map(($y, $row) => ({
				x: $x,
				y: $y,
				column: $column,
				row: $row,
			})),
		)
		.filter(
			({ column, row }) => column !== center.column || row !== center.row,
		)
		.map(({ x, y, column, row }) => {
			const offsetX = column - center.column;
			const offsetY = row - center.row;

			return {
				key: `${column}-${row}`,
				x,
				y,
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

	return {
		tiles,
		tileSize,
		centerX: width / 2,
		centerY: height / 2,
		diamondSize: tileSize * DIAMOND_SCALE,
	};
};

const UnlockMosaic: React.FC<{
	length: number;
	status: "idle" | "error" | "open";
	className?: string;
}> = ({ length, status, className }) => {
	const { ref, size } = useElementSize<HTMLDivElement>();

	const isMeasured = size.width > 0 && size.height > 0;
	const { tiles, tileSize, centerX, centerY, diamondSize } = useMemo(
		() => toGrid(size),
		[size],
	);
	const isOpen = status === "open";
	const isComplete =
		!isOpen && status !== "error" && isMeasured && length >= tiles.length;

	return (
		<div
			ref={ref}
			aria-hidden="true"
			className={cn("relative overflow-hidden bg-band", className)}
		>
			{isMeasured && (
				<svg
					viewBox={`0 0 ${size.width} ${size.height}`}
					className={cn(
						"absolute inset-0 size-full",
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
								width={tileSize}
								height={tileSize}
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
						x={centerX - diamondSize / 2}
						y={centerY - diamondSize / 2}
						width={diamondSize}
						height={diamondSize}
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
			)}
		</div>
	);
};

export { UnlockMosaic };
