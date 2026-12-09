import type { decryptVault, suggestCategories } from "business-logic-secure";

import { CategoryIcon } from "@/components/shared/CategoryIcon";
import { VaultEntryAvatar } from "@/components/shared/VaultEntryAvatar";
import { Checkbox } from "@/components/ui";

const OrganiseGroup: React.FC<{
	group: ReturnType<
		typeof suggestCategories<
			Awaited<ReturnType<typeof decryptVault>>["passwords"][number]
		>
	>["groups"][number];
	excludedIds: string[];
	isDisabled: boolean;
	onToggleEntry: (id: string) => void;
	onToggleGroup: (isIncluded: boolean) => void;
}> = ({ group, excludedIds, isDisabled, onToggleEntry, onToggleGroup }) => {
	const includedCount = group.entries.filter(
		({ id }) => !excludedIds.includes(id),
	).length;
	const isAllIncluded = includedCount === group.entries.length;

	return (
		<li className="py-3">
			<label className="flex cursor-pointer items-center gap-3 px-1">
				<Checkbox
					checked={isAllIncluded}
					disabled={isDisabled}
					aria-label={`File all into ${group.name}`}
					onCheckedChange={() => onToggleGroup(!isAllIncluded)}
				/>
				<CategoryIcon
					icon={group.icon}
					color={group.color}
					className="size-7 rounded-lg"
				/>
				<span className="min-w-0 flex-1 truncate font-medium">
					{group.name}
				</span>
				<span className="text-xs text-subtle tabular-nums">
					{!group.existingId && "New · "}
					{includedCount} of {group.entries.length}
				</span>
			</label>

			<ul className="mt-1.5 space-y-0.5 pl-8">
				{group.entries.map((entry) => (
					<li key={entry.id}>
						<label className="flex cursor-pointer items-center gap-3 rounded-lg px-1 py-1 hover:bg-muted">
							<Checkbox
								checked={!excludedIds.includes(entry.id)}
								disabled={isDisabled}
								aria-label={`File ${entry.title} into ${group.name}`}
								onCheckedChange={() => onToggleEntry(entry.id)}
							/>
							<VaultEntryAvatar entry={entry} size="md" />
							<span className="min-w-0 flex-1">
								<span className="block truncate text-sm">
									{entry.title}
								</span>
								<span className="block truncate text-xs text-subtle">
									{entry.username || "No username"}
								</span>
							</span>
						</label>
					</li>
				))}
			</ul>
		</li>
	);
};

export { OrganiseGroup };
