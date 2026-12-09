import { useDroppable } from "@dnd-kit/core";
import {
	type decryptVault,
	readFolderNaming,
	secure,
} from "business-logic-secure";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

import { LockPrivateButton } from "@/components/shared/LockPrivateButton";
import { PrivateCategoryLocked } from "@/components/shared/PrivateCategoryLocked";
import { useRestartPrivateTimer } from "@/lib/useRestartPrivateTimer";
import { cn } from "@/lib/utils";

import { HomeTile } from "../HomeTile";
import { TileSlot } from "../TileSlot";

const FolderView: React.FC<{
	category: Awaited<ReturnType<typeof decryptVault>>["categories"][number];
	entries: Awaited<ReturnType<typeof decryptVault>>["passwords"];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	isDragging: boolean;
	onOpenEntry: (id: string) => void;
	onMove: (move: { id: string; categoryId: string | null }) => void;
	onRename: (rename: { name: string; isAutoNamed: boolean }) => void;
	onTrash: (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => void;
	onClose: () => void;
}> = ({
	category,
	entries,
	categories,
	isDragging,
	onOpenEntry,
	onMove,
	onRename,
	onTrash,
	onClose,
}) => {
	const privateCategories = secure.vault.usePrivateCategories();
	const outside = useDroppable({ id: "outside" });
	const panel = useDroppable({ id: "folder-panel" });

	const [name, setName] = useState(category.name);

	const isLocked = category.isPrivate && !privateCategories.isOpen;
	const { suggestion, shouldRecommend } = readFolderNaming({
		category,
		entries,
	});

	useRestartPrivateTimer(category);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			const isInMenu =
				event.target instanceof Element &&
				!!event.target.closest('[role="menu"]');

			if (event.key === "Escape" && !isInMenu) {
				onClose();
			}
		};

		window.addEventListener("keydown", handleKeyDown);

		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [onClose]);

	const handleNameCommit = () => {
		const trimmed = name.trim();

		if (!trimmed || trimmed === category.name) {
			setName(category.name);

			return;
		}

		onRename({ name: trimmed, isAutoNamed: false });
	};

	const handleNameKeyDown = (
		event: React.KeyboardEvent<HTMLInputElement>,
	) => {
		if (event.key === "Enter") {
			event.currentTarget.blur();
		}
	};

	return (
		<div
			role="dialog"
			aria-modal="true"
			aria-label={`${category.name} folder`}
			className="fixed inset-0 z-40 flex items-center justify-center p-4"
		>
			<div
				ref={outside.setNodeRef}
				aria-hidden="true"
				onClick={onClose}
				className={cn(
					"absolute inset-0 animate-in bg-background/70 backdrop-blur-xl duration-300 fade-in",
					isDragging && outside.isOver && "bg-background/40",
				)}
			/>

			<div className="relative flex w-full max-w-md animate-in flex-col items-center duration-300 ease-out-quint fade-in zoom-in-[0.92] motion-reduce:zoom-in-100">
				<input
					value={name}
					aria-label="Folder name"
					spellCheck={false}
					onChange={(event) => setName(event.target.value)}
					onBlur={handleNameCommit}
					onKeyDown={handleNameKeyDown}
					className="mb-2 w-full bg-transparent text-center text-[1.75rem] font-medium tracking-[-0.03em] outline-none"
				/>

				<div className="mb-4 flex min-h-8 items-center gap-2">
					{category.isPrivate && privateCategories.isOpen && (
						<LockPrivateButton />
					)}
					{shouldRecommend && suggestion && (
						<button
							type="button"
							onClick={() =>
								onRename({
									name: suggestion.name,
									isAutoNamed: true,
								})
							}
							className="inline-flex animate-reveal items-center gap-1.5 rounded-full bg-popover px-3 py-1.5 text-[13px] text-muted-foreground shadow-pop transition-colors hover:text-foreground"
						>
							<Sparkles className="size-3.5" />
							Rename to {suggestion.name}
						</button>
					)}
				</div>

				<div
					ref={panel.setNodeRef}
					className={cn(
						"grid w-full grid-cols-3 gap-x-4 gap-y-6 rounded-[32px] bg-card/85 p-6 shadow-pop sm:grid-cols-4",
						isLocked && "grid-cols-1 sm:grid-cols-1",
					)}
				>
					{isLocked && <PrivateCategoryLocked name={category.name} />}
					{entries.map((entry) => (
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

				{!isLocked && (
					<p className="mt-4 text-center text-[13px] text-subtle">
						Drag an entry outside to take it out of the folder.
					</p>
				)}
			</div>
		</div>
	);
};

export { FolderView };
