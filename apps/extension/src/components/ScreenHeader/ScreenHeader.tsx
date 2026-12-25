import { VaultMark, Wordmark } from "components-secure";

const ScreenHeader: React.FC<{ children?: React.ReactNode }> = ({
	children,
}) => {
	return (
		<header className="flex h-14 shrink-0 items-center gap-2.5 border-b px-4">
			<VaultMark size="sm" />
			<Wordmark className="text-base" />
			<div className="ml-auto flex items-center gap-1">{children}</div>
		</header>
	);
};

export { ScreenHeader };
