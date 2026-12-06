import { PendingState } from "@/components/shared/PendingState";
import { Skeleton } from "@/components/ui";

import { FormRowSkeleton } from "./FormRowSkeleton";

const SKELETON_ROWS = [
	{ id: "username", label: "w-16", value: "w-44", height: "h-10" },
	{
		id: "password",
		label: "w-14",
		value: "w-52",
		height: "h-[94px]",
		isTop: true,
	},
	{ id: "totp", label: "w-16", value: "w-40", height: "h-16", isTop: true },
	{ id: "website", label: "w-14", value: "w-32", height: "h-10" },
	{ id: "category", label: "w-16", value: "w-24", height: "h-9" },
	{ id: "tags", label: "w-10", value: "w-36", height: "h-10", isTop: true },
];

const PasswordFormSkeleton: React.FC = () => {
	return (
		<PendingState label="Loading password">
			<div className="mb-8 flex min-h-9 items-center justify-between gap-3">
				<div className="flex h-5 items-center">
					<Skeleton className="h-3 w-24 rounded-sm" />
				</div>
				<Skeleton className="h-9 w-[155px] rounded-[10px]" />
			</div>

			<div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-14">
				<div className="min-w-0 pl-4">
					<p className="mb-2 text-[13px] text-subtle">Editing</p>

					<div className="flex items-center gap-4">
						<Skeleton className="size-14 shrink-0 rounded-2xl" />
						<div className="flex h-14 min-w-0 flex-1 items-center">
							<Skeleton className="h-7 w-56 rounded-md" />
						</div>
					</div>

					<div className="mt-4 border-t border-border">
						{SKELETON_ROWS.map((row) => (
							<FormRowSkeleton
								key={row.id}
								labelClassName={row.label}
								valueClassName={row.value}
								heightClassName={row.height}
								isTop={row.isTop}
							/>
						))}
					</div>
				</div>

				<div className="hidden xl:block">
					<p className="mb-2 pl-1 text-xs font-medium text-subtle">
						Preview
					</p>
					<Skeleton className="h-[163.5px] rounded-xl" />
				</div>
			</div>
		</PendingState>
	);
};

export { PasswordFormSkeleton };
