import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

import { Spinner } from "./loading";

const buttonVariants = cva(
	"relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-[background-color,color,box-shadow,transform] duration-200 ease-out-quint active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-busy:disabled:opacity-100 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive cursor-pointer",
	{
		variants: {
			variant: {
				default: "bg-foreground text-background hover:bg-foreground/85",
				destructive:
					"bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/25 dark:text-background",
				danger: "bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/25 dark:text-background",
				outline:
					"bg-card text-foreground ring-1 ring-input ring-inset hover:bg-accent",
				secondary: "bg-accent text-accent-foreground hover:bg-input/70",
				ink: "bg-foreground text-background hover:bg-foreground/85",
				ghost: "text-muted-foreground hover:bg-accent hover:text-foreground",
				link: "text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground",
			},
			size: {
				"default": "h-9 px-4 py-2 has-[>svg,>[data-slot=button-content]>svg]:px-3",
				"sm": "h-8 rounded-md gap-1.5 px-3 has-[>svg,>[data-slot=button-content]>svg]:px-2.5",
				"lg": "h-10 rounded-lg px-5 has-[>svg,>[data-slot=button-content]>svg]:px-4",
				"xl": "h-11 rounded-xl px-6 has-[>svg,>[data-slot=button-content]>svg]:px-4",
				"icon": "size-9",
				"icon-sm": "size-8",
				"icon-lg": "size-10",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Button({
	className,
	variant = "default",
	size = "default",
	asChild = false,
	isLoading = false,
	children,
	disabled,
	...props
}: React.ComponentProps<"button"> &
	VariantProps<typeof buttonVariants> & {
		asChild?: boolean;
		isLoading?: boolean;
	}) {
	const Comp = asChild ? Slot : "button";

	if (asChild) {
		return (
			<Comp
				data-slot="button"
				data-variant={variant}
				data-size={size}
				className={cn(buttonVariants({ variant, size, className }))}
				disabled={disabled || isLoading}
				{...props}
			>
				{children}
			</Comp>
		);
	}

	return (
		<Comp
			data-slot="button"
			data-variant={variant}
			data-size={size}
			className={cn(buttonVariants({ variant, size, className }))}
			disabled={disabled || isLoading}
			aria-busy={isLoading || undefined}
			{...props}
		>
			<span
				data-slot="button-content"
				aria-hidden={isLoading || undefined}
				className={cn(
					"contents",
					isLoading && "animate-[conceal_0s_120ms_forwards]",
				)}
			>
				{children}
			</span>
			{isLoading && <span className="sr-only">{children}</span>}
			{isLoading && (
				<span className="absolute inset-0 grid animate-[fade-in_0.2s_var(--ease-out-quint)_120ms_both] place-items-center">
					<Spinner />
				</span>
			)}
		</Comp>
	);
}

export { Button, buttonVariants };
