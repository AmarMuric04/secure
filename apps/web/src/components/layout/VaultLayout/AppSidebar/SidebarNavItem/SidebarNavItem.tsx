import { Lock } from "lucide-react";
import { motion } from "motion/react";

import { AnimatedCount } from "@/components/shared/AnimatedCount";
import {
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
} from "@/components/ui";
import { EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

const SidebarNavItem: React.FC<{
	label: string;
	isActive: boolean;
	count?: number;
	isWarning?: boolean;
	isLocked?: boolean;
	children: React.ReactNode;
}> = ({
	label,
	isActive,
	count,
	isWarning = false,
	isLocked = false,
	children,
}) => {
	return (
		<SidebarMenuItem>
			{isActive && (
				<motion.span
					layoutId="sidebar-active-item"
					layoutDependency={label}
					transition={{ duration: 0.3, ease: EASE_OUT }}
					className="absolute inset-0 rounded-lg bg-sidebar-accent group-data-[collapsible=icon]:size-9"
				/>
			)}
			<SidebarMenuButton
				asChild
				isActive={isActive}
				tooltip={label}
				className="relative h-9 rounded-lg px-2.5 text-muted-foreground transition-[background-color,color] duration-200 group-data-[collapsible=icon]:size-9! group-data-[collapsible=icon]:p-2.5! hover:bg-sidebar-accent/60 hover:text-foreground data-[active=true]:bg-transparent data-[active=true]:font-medium data-[active=true]:text-foreground [&>span:last-child]:transition-opacity [&>span:last-child]:delay-100 [&>span:last-child]:duration-200 group-data-[collapsible=icon]:[&>span:last-child]:[text-overflow:clip] group-data-[collapsible=icon]:[&>span:last-child]:opacity-0 group-data-[collapsible=icon]:[&>span:last-child]:delay-0 group-data-[collapsible=icon]:[&>span:last-child]:duration-75"
			>
				{children}
			</SidebarMenuButton>
			{isLocked && (
				<SidebarMenuBadge className="top-2 animate-reveal text-subtle">
					<Lock aria-hidden className="size-3" />
					<span className="sr-only">Private</span>
				</SidebarMenuBadge>
			)}
			{count !== undefined && !isLocked && (
				<SidebarMenuBadge
					className={cn(
						"top-2 animate-reveal font-normal",
						isWarning && count > 0 ? "text-warning" : "text-subtle",
					)}
				>
					<AnimatedCount value={count} />
				</SidebarMenuBadge>
			)}
		</SidebarMenuItem>
	);
};

export { SidebarNavItem };
