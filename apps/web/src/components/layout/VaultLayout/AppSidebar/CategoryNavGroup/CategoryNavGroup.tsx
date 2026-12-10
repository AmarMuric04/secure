import { Link } from "@tanstack/react-router";
import {
	countPasswordsByCategory,
	type decryptVault,
	secure,
} from "business-logic-secure";
import { Settings2 } from "lucide-react";

import { PendingState } from "@/components/shared/PendingState";
import {
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarMenu,
	Skeleton,
} from "@/components/ui";
import { cn } from "@/lib/utils";

import { SidebarNavItem } from "../SidebarNavItem";

const SKELETON_NAME_WIDTHS = ["w-12", "w-9", "w-8", "w-24", "w-16", "w-11"];

const CategoryNavGroup: React.FC<{
	vault: Awaited<ReturnType<typeof decryptVault>> | undefined;
	activeCategoryId: string | null;
}> = ({ vault, activeCategoryId }) => {
	const privateCategories = secure.vault.usePrivateCategories();

	const counts = countPasswordsByCategory(vault?.passwords ?? []);

	return (
		<SidebarGroup>
			<SidebarGroupLabel className="text-subtle">
				Categories
			</SidebarGroupLabel>
			<SidebarGroupAction asChild title="Manage categories">
				<Link to="/vault/categories" aria-label="Manage categories">
					<Settings2 />
				</Link>
			</SidebarGroupAction>
			<SidebarGroupContent>
				{!vault && (
					<PendingState
						label="Loading categories"
						className="flex w-full min-w-0 flex-col gap-1"
					>
						{SKELETON_NAME_WIDTHS.map((width) => (
							<div
								key={width}
								className="flex h-9 items-center gap-2 px-2.5 group-data-[collapsible=icon]:size-9 group-data-[collapsible=icon]:p-2.5"
							>
								<Skeleton className="mx-[3px] size-2 shrink-0 rounded-full" />
								<Skeleton
									className={cn(
										"h-3 rounded-full group-data-[collapsible=icon]:opacity-0",
										width,
									)}
								/>
							</div>
						))}
					</PendingState>
				)}

				{vault && (
					<SidebarMenu className="animate-reveal">
						{vault.categories.map((category) => (
							<SidebarNavItem
								key={category.id}
								label={category.name}
								isActive={activeCategoryId === category.id}
								count={counts[category.id] ?? 0}
								isLocked={
									category.isPrivate &&
									!privateCategories.isOpen
								}
							>
								<Link
									to="/vault"
									search={{ category: category.id }}
								>
									<span className="mx-[3px] size-2 shrink-0 rounded-full ring-[1.5px] ring-subtle ring-inset" />
									<span>{category.name}</span>
								</Link>
							</SidebarNavItem>
						))}
					</SidebarMenu>
				)}
			</SidebarGroupContent>
		</SidebarGroup>
	);
};

export { CategoryNavGroup };
