import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";

import { VaultListRowSkeleton } from "./VaultListRowSkeleton";

const SKELETON_GROUPS = [
	{
		id: "first",
		rows: [
			{ id: "first", title: "w-24", subtitle: "w-36" },
			{ id: "second", title: "w-16", subtitle: "w-28" },
		],
	},
	{
		id: "second",
		rows: [{ id: "third", title: "w-28", subtitle: "w-32" }],
	},
	{
		id: "third",
		rows: [
			{ id: "fourth", title: "w-20", subtitle: "w-40" },
			{ id: "fifth", title: "w-24", subtitle: "w-28" },
			{ id: "sixth", title: "w-14", subtitle: "w-36" },
		],
	},
];

const VaultListSkeleton: React.FC<{ isGrouped: boolean }> = ({ isGrouped }) => {
	return (
		<PendingState
			label="Loading vault"
			className="min-h-0 flex-1 overflow-hidden px-2.5 pb-3"
		>
			{SKELETON_GROUPS.map((group) => (
				<div key={group.id}>
					{isGrouped && (
						<div className="flex h-8 items-end px-2.5 pb-1">
							<div className="flex h-4 items-center">
								<Skeleton className="h-2.5 w-2.5 rounded-sm" />
							</div>
						</div>
					)}
					{group.rows.map((row) => (
						<VaultListRowSkeleton
							key={row.id}
							titleClassName={row.title}
							subtitleClassName={row.subtitle}
						/>
					))}
				</div>
			))}
		</PendingState>
	);
};

export { VaultListSkeleton };
