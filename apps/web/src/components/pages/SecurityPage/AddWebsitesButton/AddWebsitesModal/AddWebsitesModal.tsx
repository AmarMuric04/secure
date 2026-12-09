import {
	type decryptVault,
	type listMissingWebsites,
	readWebsiteInput,
	secure,
} from "business-logic-secure";
import { useState } from "react";

import { FormError } from "@/components/shared/FormError";
import { Button, Modal, useToast } from "@/components/ui";

import { MissingWebsiteRow } from "./MissingWebsiteRow";

const toInitialRows = (
	missing: ReturnType<
		typeof listMissingWebsites<
			Awaited<ReturnType<typeof decryptVault>>["passwords"][number]
		>
	>,
) =>
	Object.fromEntries(
		missing.map(({ entry, suggestion }) => [
			entry.id,
			{
				value: suggestion?.domain ?? "",
				isIncluded: Boolean(suggestion && !suggestion.isGuess),
			},
		]),
	);

const AddWebsitesForm: React.FC<{
	missing: Parameters<typeof toInitialRows>[0];
	onDone: () => void;
}> = ({ missing, onDone }) => {
	const addWebsites = secure.vault.useAddWebsites();
	const { addToast } = useToast();

	const [rows, setRows] = useState(() => toInitialRows(missing));

	const changes = missing.flatMap(({ entry }) => {
		const row = rows[entry.id];
		const url = row?.isIncluded ? readWebsiteInput(row.value) : null;

		return url ? [{ entry, url }] : [];
	});
	const countLabel =
		changes.length === 1 ? "1 website" : `${changes.length} websites`;

	const handleValueChange = ({
		id,
		value,
	}: {
		id: string;
		value: string;
	}) => {
		addWebsites.reset();
		setRows((previous) => ({
			...previous,
			[id]: { value, isIncluded: readWebsiteInput(value) !== null },
		}));
	};

	const handleIncludedChange = ({
		id,
		isIncluded,
	}: {
		id: string;
		isIncluded: boolean;
	}) => {
		addWebsites.reset();
		setRows((previous) => ({
			...previous,
			[id]: { value: previous[id]?.value ?? "", isIncluded },
		}));
	};

	const handleSubmit = (event: React.FormEvent) => {
		event.preventDefault();

		if (changes.length === 0) {
			return;
		}

		addWebsites.mutate(changes, {
			onSuccess: ({ savedCount }) => {
				addToast({
					type: "success",
					title: `Added ${savedCount === 1 ? "1 website" : `${savedCount} websites`}`,
				});
				onDone();
			},
		});
	};

	return (
		<form onSubmit={handleSubmit} className="space-y-4">
			<ul className="max-h-[50svh] divide-y divide-border overflow-y-auto pr-1">
				{missing.map(({ entry, suggestion }) => {
					const row = rows[entry.id] ?? {
						value: "",
						isIncluded: false,
					};

					return (
						<MissingWebsiteRow
							key={entry.id}
							title={entry.title}
							username={entry.username}
							value={row.value}
							isIncluded={row.isIncluded}
							isGuess={Boolean(
								suggestion?.isGuess &&
								row.value === suggestion.domain,
							)}
							isValid={readWebsiteInput(row.value) !== null}
							isDisabled={addWebsites.isPending}
							onValueChange={(value) =>
								handleValueChange({ id: entry.id, value })
							}
							onIncludedChange={(isIncluded) =>
								handleIncludedChange({
									id: entry.id,
									isIncluded,
								})
							}
						/>
					);
				})}
			</ul>

			<p className="text-xs text-muted-foreground">
				Suggestions come from each entry’s name, worked out on this
				device. Websites are encrypted before they are saved. Tick a
				guess only if it’s right.
			</p>

			<FormError message={addWebsites.error?.message} />

			<div className="flex justify-end gap-2">
				<Button
					type="button"
					variant="ghost"
					disabled={addWebsites.isPending}
					onClick={onDone}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					isLoading={addWebsites.isPending}
					disabled={changes.length === 0}
				>
					Save {countLabel}
				</Button>
			</div>
		</form>
	);
};

const AddWebsitesModal: React.FC<{
	isOpen: boolean;
	missing: Parameters<typeof toInitialRows>[0];
	onClose: () => void;
}> = ({ isOpen, missing, onClose }) => {
	return (
		<Modal
			isOpen={isOpen}
			onClose={onClose}
			size="2xl"
			title="Add missing websites"
			description="A website lets you open the site, see its icon and jump to its change-password page."
		>
			<AddWebsitesForm missing={missing} onDone={onClose} />
		</Modal>
	);
};

export { AddWebsitesModal };
