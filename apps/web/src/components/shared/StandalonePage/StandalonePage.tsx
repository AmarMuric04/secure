import { Link } from "@tanstack/react-router";
import { motion } from "motion/react";

import { VaultMark } from "@/components/shared/VaultMark";
import { Wordmark } from "@/components/shared/Wordmark";
import { EASE_OUT } from "@/lib/motion";

const StandalonePage: React.FC<{
	title: string;
	children: React.ReactNode;
}> = ({ title, children }) => {
	return (
		<div className="flex min-h-svh flex-col bg-background">
			<header className="mx-auto flex h-18 w-full max-w-6xl items-center px-5 sm:px-8">
				<Link to="/" className="flex items-center gap-3">
					<VaultMark size="sm" />
					<Wordmark />
				</Link>
			</header>

			<motion.main
				initial={{ opacity: 0, y: 12 }}
				animate={{ opacity: 1, y: 0 }}
				transition={{ duration: 0.7, ease: EASE_OUT }}
				className="mx-auto w-full max-w-6xl flex-1 px-5 pt-14 pb-20 sm:px-8 sm:pt-20 lg:pt-24"
			>
				<h1 className="max-w-4xl font-brand text-[1.9rem] leading-[1.08] font-bold tracking-[-0.02em] text-balance sm:text-[2.75rem]">
					{title}
				</h1>

				<div className="mt-10 max-w-2xl border-t border-foreground/15 pt-8 sm:mt-14">
					{children}
				</div>
			</motion.main>
		</div>
	);
};

export { StandalonePage };
