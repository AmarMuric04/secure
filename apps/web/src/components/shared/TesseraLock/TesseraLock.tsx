import { cn } from "@/lib/utils";

const TILE_SIZE = 24;
const TILE_GAP = 7;
const TILE_START = 50 - (TILE_SIZE * 1.5 + TILE_GAP);
const CLOCKWISE_TILES = [0, 1, 2, 5, 8, 7, 6, 3].map((index) => ({
	index,
	x: TILE_START + (index % 3) * (TILE_SIZE + TILE_GAP),
	y: TILE_START + Math.floor(index / 3) * (TILE_SIZE + TILE_GAP),
}));

const toLitCount = (length: number) =>
	length === 0 ? 0 : ((length - 1) % CLOCKWISE_TILES.length) + 1;

const TesseraLock: React.FC<{
	length: number;
	status: "idle" | "error" | "open";
	className?: string;
}> = ({ length, status, className }) => {
	const isOpen = status === "open";
	const litCount = isOpen ? CLOCKWISE_TILES.length : toLitCount(length);

	return (
		<div
			className={cn(
				"relative grid size-33 place-items-center rounded-[2.25rem] bg-card shadow-pop before:absolute before:-inset-3 before:rounded-[2.75rem] before:border before:border-border",
				className,
			)}
		>
			<svg
				viewBox="7 7 86 86"
				aria-hidden="true"
				className={cn(
					"size-18 overflow-visible",
					status === "error" && "motion-safe:animate-shake",
				)}
			>
				{CLOCKWISE_TILES.map((tile, order) => (
					<rect
						key={tile.index}
						x={tile.x}
						y={tile.y}
						width={TILE_SIZE}
						height={TILE_SIZE}
						rx="5"
						className={cn(
							"transition-[fill,opacity] duration-300 ease-out-quint",
							order >= litCount && "fill-foreground opacity-15",
							order < litCount &&
								status === "error" &&
								"fill-destructive",
							order < litCount &&
								status !== "error" &&
								"fill-primary",
						)}
					/>
				))}
				<rect
					x="39"
					y="39"
					width="22"
					height="22"
					rx="4"
					style={{ transformOrigin: "50px 50px" }}
					className={cn(
						"motion-safe:transition-[transform,fill] motion-safe:duration-700 motion-safe:ease-out-expo",
						isOpen
							? "scale-[1.0909] rotate-0 fill-primary"
							: "rotate-45 fill-foreground",
					)}
				/>
			</svg>
		</div>
	);
};

export { TesseraLock };
