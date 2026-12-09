import { Link } from "@tanstack/react-router";
import {
	filterVaultEntries,
	secure,
	sortVaultEntries,
	toDefaultVaultSort,
	toggleVaultSort,
	type VAULT_SORT_FIELDS,
} from "business-logic-secure";
import { ListChecks, Plus } from "lucide-react";
import { useRef, useState } from "react";

import { AnimatedCount } from "@/components/shared/AnimatedCount";
import { LockPrivateButton } from "@/components/shared/LockPrivateButton";
import { PrivateCategoryLocked } from "@/components/shared/PrivateCategoryLocked";
import { VaultSearchInput } from "@/components/shared/VaultSearchInput";
import { Button } from "@/components/ui";
import { useRestartPrivateTimer } from "@/lib/useRestartPrivateTimer";

import { OrganiseBanner } from "../OrganiseBanner";
import { UndecryptableNotice } from "../UndecryptableNotice";
import { SortMenu } from "./SortMenu";
import { useListShortcuts } from "./useListShortcuts";
import { VaultListBody } from "./VaultListBody";
import { VaultSelectionBar } from "./VaultSelectionBar";

const VaultListPanel: React.FC<{
	vault: ReturnType<typeof secure.vault.useVault>;
	categoryId: string | null;
	isFavoritesOnly: boolean;
	selectedId: string | null;
	hasKeyboardShortcuts: boolean;
	headerActions: React.ReactNode;
}> = ({
	vault,
	categoryId,
	isFavoritesOnly,
	selectedId,
	hasKeyboardShortcuts,
	headerActions,
}) => {
	const { data: user } = secure.auth.useSession();
	const privateCategories = secure.vault.usePrivateCategories();

	const [query, setQuery] = useState("");
	const [checkedIds, setCheckedIds] = useState<string[] | null>(null);
	const [sort, setSort] = useState(() =>
		toDefaultVaultSort(user?.settings.defaultSort ?? "name"),
	);
	const searchRef = useRef<HTMLInputElement>(null);

	const entries = sortVaultEntries({
		entries: filterVaultEntries({
			entries: vault.data?.passwords ?? [],
			query,
			categoryId,
			isWeakOnly: false,
			isFavoritesOnly,
		}),
		field: sort.field,
		order: sort.order,
	});
	const category = vault.data?.categories.find(
		(candidate) => candidate.id === categoryId,
	);
	const isPrivate = category?.isPrivate ?? false;
	const isLocked = isPrivate && !privateCategories.isOpen;
	const title = isFavoritesOnly
		? "Favorites"
		: (category?.name ?? "All items");
	const undecryptable = vault.data?.undecryptable ?? [];
	const listKey = [categoryId, isFavoritesOnly, sort.field, sort.order].join(
		"|",
	);
	const isAllChecked =
		!!checkedIds &&
		entries.length > 0 &&
		entries.every((entry) => checkedIds.includes(entry.id));

	useRestartPrivateTimer(category);

	useListShortcuts({
		entries,
		selectedId,
		isEnabled: hasKeyboardShortcuts,
		isSelecting: !!checkedIds,
		searchRef,
		onStopSelecting: () => setCheckedIds(null),
	});

	const handleSortChange = (field: (typeof VAULT_SORT_FIELDS)[number]) => {
		setSort(toggleVaultSort({ current: sort, field }));
	};

	const handleToggleChecked = (id: string) => {
		setCheckedIds((current) =>
			current?.includes(id)
				? current.filter((checkedId) => checkedId !== id)
				: [...(current ?? []), id],
		);
	};

	const handleCheckAll = () => {
		setCheckedIds((current) => [
			...new Set([
				...(current ?? []),
				...entries.map((entry) => entry.id),
			]),
		]);
	};

	return (
		<>
			<div className="px-4 pt-4 pb-3 sm:px-4.5 sm:pt-4.5">
				<div className="mb-3.5 flex items-center gap-2.5">
					<h1 className="truncate text-[1.375rem] leading-tight font-medium tracking-[-0.03em]">
						{title}
					</h1>
					{!vault.isPending && !isLocked && (
						<AnimatedCount
							value={entries.length}
							className="animate-reveal text-subtle"
						/>
					)}
					<span className="ml-auto flex items-center gap-1">
						{isPrivate && privateCategories.isOpen && (
							<LockPrivateButton />
						)}
						{headerActions}
						<Button
							variant="ghost"
							size="icon"
							aria-label={
								checkedIds ? "Stop selecting" : "Select entries"
							}
							aria-pressed={!!checkedIds}
							disabled={!vault.data || isLocked}
							onClick={() =>
								setCheckedIds(checkedIds ? null : [])
							}
							className="size-8 rounded-lg text-muted-foreground aria-pressed:bg-accent aria-pressed:text-foreground"
						>
							<ListChecks />
						</Button>
					</span>
					<Button asChild size="sm" className="rounded-lg">
						<Link to="/vault/new">
							<Plus />
							New
						</Link>
					</Button>
				</div>
				<div className="flex items-center gap-1.5">
					<VaultSearchInput
						ref={searchRef}
						value={query}
						placeholder="Search vault"
						onChange={setQuery}
					/>
					<SortMenu sort={sort} onChange={handleSortChange} />
				</div>
			</div>

			{undecryptable.length > 0 && (
				<UndecryptableNotice entries={undecryptable} />
			)}

			{vault.data && <OrganiseBanner vault={vault.data} />}

			{category && isLocked ? (
				<PrivateCategoryLocked name={category.name} />
			) : (
				<VaultListBody
					vault={vault}
					listKey={listKey}
					entries={entries}
					isGrouped={sort.field === "title" && !query}
					selectedId={selectedId}
					checkedIds={checkedIds}
					hasQuery={!!query}
					onToggleChecked={handleToggleChecked}
					onClearSearch={() => setQuery("")}
				/>
			)}

			{checkedIds && vault.data && (
				<VaultSelectionBar
					vault={vault.data}
					checkedIds={checkedIds}
					isAllChecked={isAllChecked}
					onCheckAll={handleCheckAll}
					onCheckNone={() => setCheckedIds([])}
					onDone={() => setCheckedIds(null)}
				/>
			)}
		</>
	);
};

export { VaultListPanel };
