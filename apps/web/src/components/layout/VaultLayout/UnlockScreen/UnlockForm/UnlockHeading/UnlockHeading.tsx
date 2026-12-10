import { AccountChip } from "./AccountChip";

const toGreeting = (name: string | null) => {
	const firstName = name?.trim().split(/\s+/)[0];

	return firstName ? `Welcome back, ${firstName}.` : "Welcome back.";
};

const UnlockHeading: React.FC<{
	isSetup: boolean;
	email: string;
	name: string | null;
}> = ({ isSetup, email, name }) => {
	return (
		<>
			<p className="flex items-center gap-2 font-mono text-xs tracking-wide text-subtle uppercase">
				<span
					aria-hidden="true"
					className="size-1.5 rotate-45 rounded-[1px] bg-primary"
				/>
				{isSetup ? "One more step" : "Vault locked"}
			</p>
			<h1 className="mt-4 font-brand text-[1.85rem] leading-[1.1] font-bold tracking-[-0.02em] text-balance sm:text-[2.5rem]">
				{isSetup ? "Set your master password." : toGreeting(name)}
			</h1>
			<p className="mt-4 text-pretty text-muted-foreground">
				{isSetup
					? "It encrypts your vault on this device and is separate from your sign-in."
					: "Enter your master password to open your vault."}
			</p>

			<AccountChip email={email} />
		</>
	);
};

export { UnlockHeading };
