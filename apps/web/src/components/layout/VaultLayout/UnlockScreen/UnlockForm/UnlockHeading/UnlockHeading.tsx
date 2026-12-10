import { AccountChip } from "./AccountChip";

const UnlockHeading: React.FC<{ isSetup: boolean; email: string }> = ({
	isSetup,
	email,
}) => {
	return (
		<>
			<h1 className="font-brand text-[1.75rem] leading-[1.1] font-bold tracking-[-0.02em] text-balance sm:text-[2.25rem]">
				{isSetup ? "Set your master password" : "Vault locked"}
			</h1>
			<p className="mt-4 text-pretty text-muted-foreground">
				{isSetup
					? "It encrypts your vault on this device and is separate from your sign-in."
					: "Enter your master password to continue."}
			</p>

			<AccountChip email={email} />
		</>
	);
};

export { UnlockHeading };
