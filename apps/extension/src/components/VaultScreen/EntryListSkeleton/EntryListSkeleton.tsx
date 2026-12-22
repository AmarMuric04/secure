import { Skeleton } from "ui";

const ROWS = [0, 1, 2, 3, 4, 5, 6];

const EntryListSkeleton: React.FC = () => {
	return (
		<ul className="min-h-0 flex-1 overflow-hidden px-1.5 pb-2">
			{ROWS.map((row) => (
				<li key={row} className="flex h-14 items-center gap-3 px-2.5">
					<Skeleton className="size-9 rounded-[11px]" />
					<div className="flex flex-1 flex-col gap-1.5">
						<Skeleton className="h-4 w-32 rounded" />
						<Skeleton className="h-3.5 w-44 rounded" />
					</div>
				</li>
			))}
		</ul>
	);
};

export { EntryListSkeleton };
