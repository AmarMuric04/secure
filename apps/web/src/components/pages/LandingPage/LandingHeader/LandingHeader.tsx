import { Link } from "@tanstack/react-router";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { VaultMark } from "@/components/shared/VaultMark";
import { Wordmark } from "@/components/shared/Wordmark";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utils";

const SECTION_LINKS = [
	{ href: "#how-it-works", label: "How it works" },
	{ href: "#features", label: "Features" },
	{ href: "#by-design", label: "By design" },
];

const HeaderActions: React.FC<{ isAuthenticated: boolean }> = ({
	isAuthenticated,
}) => {
	return (
		<div className="grid items-center justify-items-end">
			<div
				inert={isAuthenticated}
				className={cn(
					"col-start-1 row-start-1 flex items-center gap-1.5 transition-opacity duration-300 ease-out sm:gap-3",
					isAuthenticated && "opacity-0",
				)}
			>
				<Link
					to="/login"
					className="px-2 py-1 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
				>
					Sign in
				</Link>
				<Button asChild variant="ink">
					<Link to="/register">Create a vault</Link>
				</Button>
			</div>

			<div
				inert={!isAuthenticated}
				className={cn(
					"col-start-1 row-start-1 transition-opacity duration-300 ease-out",
					!isAuthenticated && "opacity-0",
				)}
			>
				<Button asChild variant="ink">
					<Link to="/vault">Open your vault</Link>
				</Button>
			</div>
		</div>
	);
};

const LandingHeader: React.FC<{ isAuthenticated: boolean }> = ({
	isAuthenticated,
}) => {
	const { resolvedTheme, setTheme } = useTheme();

	const isDark = resolvedTheme === "dark";

	const handleThemeToggle = () => {
		setTheme(isDark ? "light" : "dark");
	};

	return (
		<header className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
			<Link to="/" className="flex items-center gap-3">
				<VaultMark size="sm" />
				<Wordmark />
			</Link>

			<nav
				aria-label="Sections"
				className="hidden items-center gap-8 text-sm text-muted-foreground md:flex"
			>
				{SECTION_LINKS.map((link) => (
					<a
						key={link.href}
						href={link.href}
						className="transition-colors hover:text-foreground"
					>
						{link.label}
					</a>
				))}
			</nav>

			<div className="flex items-center gap-1.5 sm:gap-3">
				<button
					type="button"
					aria-label={
						isDark ? "Switch to light mode" : "Switch to dark mode"
					}
					onClick={handleThemeToggle}
					className="hidden size-9 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground sm:grid"
				>
					{isDark ? (
						<Sun className="size-4" />
					) : (
						<Moon className="size-4" />
					)}
				</button>

				<HeaderActions isAuthenticated={isAuthenticated} />
			</div>
		</header>
	);
};

export { LandingHeader };
