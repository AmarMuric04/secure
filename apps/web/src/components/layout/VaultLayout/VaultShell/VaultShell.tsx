import type { useLocation } from "@tanstack/react-router";
import { motion } from "motion/react";

import { VaultMark } from "@/components/shared/VaultMark";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";
import { PAGE_SCROLL_ID } from "@/lib/scroll";
import { cn } from "@/lib/utils";

import { AppSidebar } from "../AppSidebar";
import { OfflineBanner } from "../OfflineBanner";
import { OutboxSync } from "../OutboxSync";

const VaultShell: React.FC<{
	lockAtRef: React.RefObject<number>;
	location: Pick<ReturnType<typeof useLocation>, "pathname" | "search">;
	isSplitView: boolean;
	contentKey: string | undefined;
	className?: string;
	children: React.ReactNode;
}> = ({
	lockAtRef,
	location,
	isSplitView,
	contentKey,
	className,
	children,
}) => {
	return (
		<SidebarProvider className={className}>
			<AppSidebar lockAtRef={lockAtRef} location={location} />
			<SidebarInset className="h-svh min-h-0 overflow-hidden bg-card md:h-[calc(100svh-1rem)] md:peer-data-[variant=inset]:shadow-panel">
				<header className="flex h-12 shrink-0 items-center gap-2 border-b px-2 md:hidden">
					<SidebarTrigger className="size-9" />
					<VaultMark size="sm" />
					<span className="text-[15px] font-semibold tracking-tight">
						Sealed
					</span>
				</header>

				<OfflineBanner />
				<OutboxSync />

				<motion.div
					key={contentKey}
					data-scroll-restoration-id={PAGE_SCROLL_ID}
					initial={{ opacity: 0, y: 8 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.35, ease: EASE_OUT }}
					className={cn(
						"flex min-h-0 flex-1 flex-col",
						!isSplitView && "overflow-y-auto p-4 sm:p-6",
					)}
				>
					{isSplitView ? (
						children
					) : (
						<div className="mx-auto w-full max-w-5xl">
							{children}
						</div>
					)}
				</motion.div>
			</SidebarInset>
		</SidebarProvider>
	);
};

export { VaultShell };
