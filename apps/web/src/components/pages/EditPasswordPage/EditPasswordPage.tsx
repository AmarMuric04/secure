import { Link, useNavigate } from "@tanstack/react-router";
import {
	secure,
	toUpdatedEntry,
	type toPasswordEntryFields,
} from "business-logic-secure";
import { ArrowLeft } from "lucide-react";
import { useState } from "react";

import { useIdentityGate } from "@/components/shared/IdentityGate";
import { PasswordEntryFallback } from "@/components/shared/PasswordEntryFallback";
import { PasswordForm } from "@/components/shared/PasswordForm";
import { useToast } from "@/components/ui";
import { Route } from "@/routes/vault/$id/edit";

import { ConfirmToEdit } from "./ConfirmToEdit";

const EditPasswordPage: React.FC = () => {
	const { id } = Route.useParams();
	const navigate = useNavigate();
	const { addToast } = useToast();
	const vault = secure.vault.useVault({ includeDeleted: false });
	const updatePassword = secure.vault.useUpdatePassword();
	const passkeyGate = secure.vault.usePasskeyGate();
	const requestAccess = useIdentityGate();

	const [grantedEntryId, setGrantedEntryId] = useState<string | null>(null);

	const entry = vault.data?.passwords.find(
		(password) => password.id === id && !password.deletedAt,
	);
	const isGranted =
		!!entry &&
		(grantedEntryId === entry.id || !passkeyGate.needsConfirmation(entry));

	if (entry && isGranted && grantedEntryId !== entry.id) {
		setGrantedEntryId(entry.id);
	}

	const handleSubmit = ({
		fields,
		loadedFields,
	}: {
		fields: ReturnType<typeof toPasswordEntryFields>;
		loadedFields: ReturnType<typeof toPasswordEntryFields>;
	}) => {
		if (!entry) {
			return;
		}

		updatePassword.mutate(
			toUpdatedEntry({ entry, fields, loadedFields, now: Date.now() }),
			{
				onSuccess: () => {
					addToast({
						type: "success",
						title: "Password updated",
						message: "Your changes have been encrypted and saved",
					});
					void navigate({ to: "/vault", search: { entry: id } });
				},
			},
		);
	};

	const handleCancel = () => {
		void navigate({ to: "/vault", search: { entry: id } });
	};

	const handleRetry = () => {
		void vault.refetch();
	};

	const handleConfirm = async () => {
		const isConfirmed = await requestAccess(entry);

		if (isConfirmed && entry) {
			setGrantedEntryId(entry.id);
		}

		return isConfirmed;
	};

	if (!entry) {
		return (
			<PasswordEntryFallback
				isPending={vault.isPending}
				error={vault.error}
				onRetry={handleRetry}
			/>
		);
	}

	if (!isGranted) {
		return <ConfirmToEdit entryId={entry.id} onConfirm={handleConfirm} />;
	}

	return (
		<PasswordForm
			key={entry.id}
			entry={entry}
			eyebrow="Editing"
			leading={
				<Link
					to="/vault"
					search={{ entry: id }}
					className="inline-flex max-w-full items-center gap-1.5 rounded-md text-sm text-muted-foreground transition-colors hover:text-foreground"
				>
					<ArrowLeft className="size-3.5 shrink-0" />
					<span className="truncate">{entry.title}</span>
				</Link>
			}
			submitLabel="Save changes"
			isSaving={updatePassword.isPending}
			error={updatePassword.error?.message}
			onEdit={updatePassword.reset}
			onSubmit={handleSubmit}
			onCancel={handleCancel}
		/>
	);
};

export { EditPasswordPage };
