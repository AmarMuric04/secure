import { cn } from "@/lib/utils";

const Wordmark: React.FC<{ className?: string }> = ({ className }) => {
	return (
		<span
			className={cn(
				"font-brand text-xl leading-none font-bold tracking-[0.03em] text-foreground uppercase",
				className,
			)}
		>
			Tessera
		</span>
	);
};

export { Wordmark };
