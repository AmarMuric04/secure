import { secure } from "business-logic-secure";

const AccountChip: React.FC<{ email: string }> = ({ email }) => {
	const logout = secure.auth.useLogout();

	return (
		<div className="mt-6 flex max-w-full items-center gap-2.5 text-sm">
			<span
				aria-hidden="true"
				className="grid size-6 shrink-0 place-items-center rounded-md bg-primary-soft text-xs font-semibold text-primary uppercase"
			>
				{email.charAt(0)}
			</span>

			<span className="min-w-0 truncate font-medium">{email}</span>

			<button
				type="button"
				disabled={logout.isPending}
				className="shrink-0 text-muted-foreground underline decoration-foreground/20 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground"
				onClick={() => logout.mutate()}
			>
				Not you?
			</button>
		</div>
	);
};

export { AccountChip };
