import {
	type decryptVault,
	groupEntriesByInitial,
	type secure,
} from "business-logic-secure";
import { Key } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { QueryErrorState } from "@/components/shared/QueryErrorState";
import { Button } from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { VaultListRow } from "../../VaultListRow";
import { VaultListSkeleton } from "../VaultListSkeleton";

const STAGGERED_ROW_LIMIT = 14;
const LIST_VARIANTS = {
	hidden: {},
	visible: { transition: { staggerChildren: 0.025 } },
};
const ROW_VARIANTS = {
	hidden: { opacity: 0, y: 6 },
	visible: {
		opacity: 1,
		y: 0,
		transition: { duration: 0.3, ease: EASE_OUT },
	},
};

const VaultListBody: React.FC<{
	vault: ReturnType<typeof secure.vault.useVault>;
	listKey: string;
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	isGrouped: boolean;
	selectedId: string | null;
	checkedIds: string[] | null;
	hasQuery: boolean;
	onToggleChecked: (id: string) => void;
	onClearSearch: () => void;
}> = ({
	vault,
	listKey,
	entries,
	isGrouped,
	selectedId,
	checkedIds,
	hasQuery,
	onToggleChecked,
	onClearSearch,
}) => {
	const [skeletonListKey, setSkeletonListKey] = useState(
		vault.isPending ? listKey : null,
	);

	const groups = isGrouped
		? groupEntriesByInitial(entries)
		: [{ initial: null, entries }];
	const staggeredIds = entries
		.slice(0, STAGGERED_ROW_LIMIT)
		.map((entry) => entry.id);
	const isReplacingSkeleton = listKey === skeletonListKey;

	if (vault.isPending && !isReplacingSkeleton) {
		setSkeletonListKey(listKey);
	}

	if (!vault.isPending && skeletonListKey && !isReplacingSkeleton) {
		setSkeletonListKey(null);
	}

	if (vault.isPending) {
		return <VaultListSkeleton isGrouped={isGrouped} />;
	}

	if (vault.isError) {
		return (
			<QueryErrorState
				title="Failed to load vault"
				message={vault.error.message}
				onRetry={() => void vault.refetch()}
			/>
		);
	}

	if (entries.length === 0) {
		return (
			<div className="flex animate-reveal flex-col items-center gap-3 px-6 py-12 text-center text-subtle">
				<Key className="size-5" />
				{hasQuery ? "Nothing matches your search" : "Nothing here yet"}
				{hasQuery && (
					<Button variant="outline" size="sm" onClick={onClearSearch}>
						Clear search
					</Button>
				)}
			</div>
		);
	}

	return (
		<motion.div
			key={listKey}
			layoutScroll
			variants={LIST_VARIANTS}
			initial={isReplacingSkeleton ? false : "hidden"}
			animate="visible"
			className={cn(
				"min-h-0 flex-1 overflow-y-auto px-2.5 pb-3",
				isReplacingSkeleton && "animate-reveal",
			)}
		>
			{groups.map((group) => (
				<div key={group.initial ?? "all"}>
					{group.initial && (
						<p className="px-2.5 pt-3 pb-1 text-xs font-medium text-subtle">
							{group.initial}
						</p>
					)}
					{group.entries.map((entry) => (
						<motion.div
							key={entry.id}
							variants={
								staggeredIds.includes(entry.id)
									? ROW_VARIANTS
									: undefined
							}
						>
							<VaultListRow
								entry={entry}
								isSelected={entry.id === selectedId}
								selection={
									checkedIds && {
										isChecked: checkedIds.includes(
											entry.id,
										),
										onToggle: onToggleChecked,
									}
								}
							/>
						</motion.div>
					))}
				</div>
			))}
		</motion.div>
	);
};

export { VaultListBody };
