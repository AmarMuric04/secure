import { secure } from "business-logic-secure";

const AccountChip: React.FC<{ email: string }> = ({ email }) => {
	const logout = secure.auth.useLogout();

	return (
		<div className="mt-6 inline-flex h-9 max-w-full items-center gap-2.5 rounded-full bg-card pr-4 pl-1.5 text-sm shadow-panel">
			<span
				aria-hidden="true"
				className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-semibold text-primary uppercase"
			>
				{email.charAt(0)}
			</span>

			<span className="min-w-0 truncate font-medium">{email}</span>

			<span
				aria-hidden="true"
				className="size-0.75 shrink-0 rounded-full bg-subtle"
			/>

			<button
				type="button"
				disabled={logout.isPending}
				className="shrink-0 text-muted-foreground transition-colors hover:text-foreground"
				onClick={() => logout.mutate()}
			>
				Not you?
			</button>
		</div>
	);
};

export { AccountChip };
