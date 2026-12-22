import {
	type decryptVault,
	secure,
	toWebsiteLink,
} from "business-logic-secure";
import { VaultEntryAvatar } from "components-secure";
import { Check, Copy, ExternalLink, KeyRound } from "lucide-react";
import { useState } from "react";
import { Button } from "ui";

import { copySecret } from "@/lib/copySecret";

const COPIED_FEEDBACK_MS = 1_500;

const EntryRow: React.FC<{
	entry: Awaited<ReturnType<typeof decryptVault>>["passwords"][number];
	clearAfterSeconds: number;
	isPasswordLocked: boolean;
}> = ({ entry, clearAfterSeconds, isPasswordLocked }) => {
	const markPasswordUsed = secure.vault.useMarkPasswordUsed();

	const [copiedField, setCopiedField] = useState<
		"username" | "password" | null
	>(null);

	const website = toWebsiteLink(entry.url);

	const handleCopy = async ({
		field,
		value,
	}: {
		field: "username" | "password";
		value: string;
	}) => {
		await copySecret({ value, clearAfterSeconds });
		setCopiedField(field);
		window.setTimeout(() => setCopiedField(null), COPIED_FEEDBACK_MS);

		if (field === "password") {
			markPasswordUsed.mutate(entry);
		}
	};

	const handleCopyUsername = () => {
		void handleCopy({ field: "username", value: entry.username ?? "" });
	};

	const handleCopyPassword = () => {
		void handleCopy({ field: "password", value: entry.password });
	};

	return (
		<li className="group flex h-14 items-center gap-3 rounded-lg px-2.5 hover:bg-accent/60">
			<VaultEntryAvatar entry={entry} />

			<div className="min-w-0 flex-1">
				<p className="truncate text-sm font-medium">{entry.title}</p>
				<p className="truncate text-[13px] text-subtle">
					{entry.username || website?.hostname || "No username"}
				</p>
			</div>

			<div className="flex shrink-0 items-center">
				{entry.username && (
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={`Copy username for ${entry.title}`}
						title="Copy username"
						onClick={handleCopyUsername}
					>
						{copiedField === "username" ? <Check /> : <Copy />}
					</Button>
				)}

				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={`Copy password for ${entry.title}`}
					title={
						isPasswordLocked
							? "Your settings require a passkey, so copy passwords in Tessera"
							: "Copy password"
					}
					disabled={isPasswordLocked}
					onClick={handleCopyPassword}
				>
					{copiedField === "password" ? <Check /> : <KeyRound />}
				</Button>

				{website && (
					<Button
						variant="ghost"
						size="icon-sm"
						aria-label={`Open ${website.hostname}`}
						title={`Open ${website.hostname}`}
						asChild
					>
						<a href={website.href} target="_blank" rel="noreferrer">
							<ExternalLink />
						</a>
					</Button>
				)}
			</div>
		</li>
	);
};

export { EntryRow };
