import { cn } from "@/lib/utils";

const DropMarker: React.FC<{ side: "before" | "after" }> = ({ side }) => {
	return (
		<span
			aria-hidden="true"
			className={cn(
				"pointer-events-none absolute top-0 h-15 w-0.5 animate-in rounded-full bg-primary duration-150 fade-in",
				side === "before" ? "-left-1.75" : "-right-1.75",
			)}
		/>
	);
};

export { DropMarker };
