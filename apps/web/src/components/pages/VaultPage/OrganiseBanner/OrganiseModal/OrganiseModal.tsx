import {
	type decryptVault,
	secure,
	type suggestCategories,
} from "business-logic-secure";
import { useState } from "react";

import { FormError } from "@/components/shared/FormError";
import { Button, Modal, useToast } from "@/components/ui";

import { OrganiseGroup } from "./OrganiseGroup";

const toEntryCount = (count: number) =>
	`${count} ${count === 1 ? "entry" : "entries"}`;

const OrganiseModal: React.FC<{
	groups: ReturnType<
		typeof suggestCategories<
			Awaited<ReturnType<typeof decryptVault>>["passwords"][number]
		>
	>["groups"];
	onClose: () => void;
}> = ({ groups, onClose }) => {
	const fileSuggestions = secure.vault.useFileSuggestions();
	const { addToast } = useToast();

	const [suggested] = useState(groups);
	const [excludedIds, setExcludedIds] = useState<string[]>([]);

	const changes = suggested
		.map((group) => ({
			existingId: group.existingId,
			name: group.name,
			icon: group.icon,
			color: group.color,
			entryIds: group.entries
				.map(({ id }) => id)
				.filter((id) => !excludedIds.includes(id)),
		}))
		.filter(({ entryIds }) => entryIds.length > 0);
	const filedCount = changes.reduce(
		(total, change) => total + change.entryIds.length,
		0,
	);

	const handleToggleEntry = (id: string) => {
		setExcludedIds((current) =>
			current.includes(id)
				? current.filter((excludedId) => excludedId !== id)
				: [...current, id],
		);
	};

	const handleToggleGroup = ({
		ids,
		isIncluded,
	}: {
		ids: string[];
		isIncluded: boolean;
	}) => {
		setExcludedIds((current) =>
			isIncluded
				? current.filter((id) => !ids.includes(id))
				: [...new Set([...current, ...ids])],
		);
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		fileSuggestions.mutate(changes, {
			onSuccess: ({ createdCount }) => {
				addToast({
					type: "success",
					title: `Filed ${toEntryCount(filedCount)}`,
					message:
						createdCount > 0
							? `Created ${createdCount} ${createdCount === 1 ? "category" : "categories"}`
							: undefined,
				});
				onClose();
			},
		});
	};

	return (
		<Modal
			isOpen
			onClose={onClose}
			size="2xl"
			title="Organise your vault"
			description="Each suggestion comes from the entry’s site or name, worked out on this device. Untick anything that doesn’t fit."
		>
			<form onSubmit={handleSubmit} className="space-y-4">
				<ul className="max-h-[55svh] divide-y divide-border overflow-y-auto pr-1">
					{suggested.map((group) => (
						<OrganiseGroup
							key={group.name}
							group={group}
							excludedIds={excludedIds}
							isDisabled={fileSuggestions.isPending}
							onToggleEntry={handleToggleEntry}
							onToggleGroup={(isIncluded) =>
								handleToggleGroup({
									ids: group.entries.map(({ id }) => id),
									isIncluded,
								})
							}
						/>
					))}
				</ul>

				<FormError message={fileSuggestions.error?.message} />

				<div className="flex justify-end gap-2">
					<Button
						type="button"
						variant="ghost"
						disabled={fileSuggestions.isPending}
						onClick={onClose}
					>
						Cancel
					</Button>
					<Button
						type="submit"
						isLoading={fileSuggestions.isPending}
						disabled={filedCount === 0}
					>
						File {toEntryCount(filedCount)}
					</Button>
				</div>
			</form>
		</Modal>
	);
};

export { OrganiseModal };
