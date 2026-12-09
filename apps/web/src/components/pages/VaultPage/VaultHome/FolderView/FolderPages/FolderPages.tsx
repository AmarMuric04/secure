import { type decryptVault, toFolderPages } from "business-logic-secure";
import { useReducedMotion } from "motion/react";
import { useRef, useState } from "react";

import { cn } from "@/lib/utils";

import { HomeTile } from "../../HomeTile";
import { TileSlot } from "../../TileSlot";

const FolderPages: React.FC<{
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	onOpenEntry: (id: string) => void;
	onMove: (move: { id: string; categoryId: string | null }) => void;
	onTrash: (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => void;
}> = ({ entries, categories, onOpenEntry, onMove, onTrash }) => {
	const isReducedMotion = useReducedMotion();
	const scrollRef = useRef<HTMLDivElement>(null);

	const [pageIndex, setPageIndex] = useState(0);

	const pages = toFolderPages(entries);

	const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
		const { scrollLeft, clientWidth } = event.currentTarget;

		setPageIndex(Math.round(scrollLeft / clientWidth));
	};

	const handleGoToPage = (index: number) => {
		const scroller = scrollRef.current;

		scroller?.scrollTo({
			left: index * scroller.clientWidth,
			behavior: isReducedMotion ? "auto" : "smooth",
		});
	};

	return (
		<>
			<div
				ref={scrollRef}
				onScroll={handleScroll}
				className="flex snap-x snap-mandatory [scrollbar-width:none] overflow-x-auto overscroll-x-contain"
			>
				{pages.map((page, index) => (
					<div
						key={page[0]?.id ?? index}
						aria-label={`Page ${index + 1} of ${pages.length}`}
						role="group"
						className="grid w-full shrink-0 snap-start grid-cols-3 content-start gap-x-4 gap-y-6 p-6"
					>
						{page.map((entry) => (
							<TileSlot key={entry.id}>
								<HomeTile
									entry={entry}
									categories={categories}
									isArmed={false}
									isDragDisabled={false}
									onOpen={onOpenEntry}
									onMove={onMove}
									onTrash={onTrash}
								/>
							</TileSlot>
						))}
					</div>
				))}
			</div>

			{pages.length > 1 && (
				<div className="flex justify-center gap-1 pb-4">
					{pages.map((page, index) => (
						<button
							key={page[0]?.id ?? index}
							type="button"
							aria-label={`Go to page ${index + 1}`}
							aria-current={index === pageIndex}
							onClick={() => handleGoToPage(index)}
							className="grid size-5 place-items-center"
						>
							<span
								className={cn(
									"size-1.5 rounded-full bg-foreground/25 transition-colors duration-200",
									index === pageIndex && "bg-foreground",
								)}
							/>
						</button>
					))}
				</div>
			)}
		</>
	);
};

export { FolderPages };
