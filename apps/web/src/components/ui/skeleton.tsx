import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="skeleton"
			aria-hidden="true"
			className={cn(
				"rounded-md bg-foreground/6 bg-size-[200vw_100%] bg-fixed motion-safe:animate-skeleton motion-safe:bg-[linear-gradient(100deg,transparent_40%,color-mix(in_oklab,var(--foreground)_5%,transparent)_50%,transparent_60%)] dark:bg-foreground/7",
				className,
			)}
			{...props}
		/>
	);
}

export { Skeleton };
