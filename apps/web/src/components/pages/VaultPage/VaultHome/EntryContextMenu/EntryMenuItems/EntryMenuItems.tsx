import { useNavigate } from "@tanstack/react-router";
import {
	type decryptVault,
	secure,
	toWebsiteLink,
} from "business-logic-secure";
import {
	Check,
	ExternalLink,
	FolderInput,
	KeyRound,
	PanelRightOpen,
	Pencil,
	Star,
	Trash2,
	User,
} from "lucide-react";

import { useIdentityGate } from "@/components/shared/IdentityGate";
import {
	ContextMenuItem,
	ContextMenuSeparator,
	ContextMenuSub,
	ContextMenuSubContent,
	ContextMenuSubTrigger,
	useToast,
} from "@/components/ui";
import { useCopySecret } from "@/lib/useCopySecret";

const EntryMenuItems: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	onOpen: (id: string) => void;
	onMove: (move: { id: string; categoryId: string | null }) => void;
	onTrash: (
		entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number],
	) => void;
}> = ({ entry, categories, onOpen, onMove, onTrash }) => {
	const navigate = useNavigate();
	const { addToast } = useToast();
	const updatePassword = secure.vault.useUpdatePassword();
	const markPasswordUsed = secure.vault.useMarkPasswordUsed();
	const requestAccess = useIdentityGate();
	const copySecret = useCopySecret();

	const websiteLink = toWebsiteLink(entry.url);
	const folders = categories.toSorted(($first, $second) =>
		$first.name.localeCompare($second.name),
	);

	const handleCopyUsername = () => {
		void copySecret({ value: entry.username ?? "", label: "Username" });
	};

	const handleCopyPassword = async () => {
		if (!(await requestAccess(entry))) {
			return;
		}

		if (await copySecret({ value: entry.password, label: "Password" })) {
			markPasswordUsed.mutate(entry);
		}
	};

	const handleOpenWebsite = () => {
		if (websiteLink) {
			window.open(websiteLink.href, "_blank", "noopener,noreferrer");
		}
	};

	const handleToggleFavorite = () => {
		updatePassword.mutate(
			{ ...entry, favorite: !entry.favorite },
			{
				onError: (error) =>
					addToast({
						type: "error",
						title: "Could not update favorite",
						message: error.message,
					}),
			},
		);
	};

	const handleEdit = () => {
		void navigate({ to: "/vault/$id/edit", params: { id: entry.id } });
	};

	return (
		<>
			<ContextMenuItem onSelect={() => onOpen(entry.id)}>
				<PanelRightOpen />
				Open
			</ContextMenuItem>
			{entry.username && (
				<ContextMenuItem onSelect={handleCopyUsername}>
					<User />
					Copy username
				</ContextMenuItem>
			)}
			<ContextMenuItem onSelect={() => void handleCopyPassword()}>
				<KeyRound />
				Copy password
			</ContextMenuItem>
			{websiteLink && (
				<ContextMenuItem onSelect={handleOpenWebsite}>
					<ExternalLink />
					Open website
				</ContextMenuItem>
			)}

			<ContextMenuSeparator />

			<ContextMenuItem onSelect={handleToggleFavorite}>
				<Star />
				{entry.favorite ? "Remove from favorites" : "Add to favorites"}
			</ContextMenuItem>
			<ContextMenuSub>
				<ContextMenuSubTrigger>
					<FolderInput />
					Move to
				</ContextMenuSubTrigger>
				<ContextMenuSubContent className="max-h-80 w-48 overflow-y-auto">
					{folders.map((category) => (
						<ContextMenuItem
							key={category.id}
							disabled={category.id === entry.categoryId}
							onSelect={() =>
								onMove({
									id: entry.id,
									categoryId: category.id,
								})
							}
						>
							<span className="flex-1 truncate">
								{category.name}
							</span>
							{category.id === entry.categoryId && <Check />}
						</ContextMenuItem>
					))}
					{folders.length > 0 && <ContextMenuSeparator />}
					<ContextMenuItem
						disabled={entry.categoryId === null}
						onSelect={() =>
							onMove({ id: entry.id, categoryId: null })
						}
					>
						No folder
					</ContextMenuItem>
				</ContextMenuSubContent>
			</ContextMenuSub>
			<ContextMenuItem onSelect={handleEdit}>
				<Pencil />
				Edit
			</ContextMenuItem>

			<ContextMenuSeparator />

			<ContextMenuItem
				variant="destructive"
				onSelect={() => onTrash(entry)}
			>
				<Trash2 />
				Move to trash
			</ContextMenuItem>
		</>
	);
};

export { EntryMenuItems };
