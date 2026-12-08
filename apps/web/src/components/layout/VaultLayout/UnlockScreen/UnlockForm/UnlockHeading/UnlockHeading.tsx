import { AccountChip } from "./AccountChip";

const UnlockHeading: React.FC<{ isSetup: boolean; email: string }> = ({
	isSetup,
	email,
}) => {
	return (
		<>
			<h1 className="text-[2.5rem] leading-[1.05] font-medium tracking-[-0.045em] text-balance sm:text-5xl">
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
