import { Link, type useLocation } from "@tanstack/react-router";
import {
	buildSecurityReport,
	listFavoriteEntries,
	secure,
} from "business-logic-secure";
import { BarChart3, LayoutGrid, ShieldAlert, Star, Trash2 } from "lucide-react";
import { useEffect } from "react";

import { VaultMark } from "@/components/shared/VaultMark";
import { Wordmark } from "@/components/shared/Wordmark";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarRail,
	SidebarTrigger,
	useSidebar,
} from "@/components/ui";

import { NavUser } from "../NavUser";
import { AutoLockCard } from "./AutoLockCard";
import { CategoryNavGroup } from "./CategoryNavGroup";
import { PrivateTimerCard } from "./PrivateTimerCard";
import { SidebarNavItem } from "./SidebarNavItem";

const AppSidebar: React.FC<{
	lockAtRef: React.RefObject<number>;
	location: Pick<ReturnType<typeof useLocation>, "pathname" | "search">;
}> = ({ lockAtRef, location: { pathname, search } }) => {
	const { state, setOpenMobile } = useSidebar();
	const vault = secure.vault.useVault({ includeDeleted: false });
	const audit = secure.vault.useVaultAudit();

	const passwords = vault.data?.passwords ?? [];
	const isVaultRoute = pathname === "/vault" || pathname === "/vault/";
	const isFavorites = isVaultRoute && search.filter === "favorites";
	const activeCategoryId = isVaultRoute ? (search.category ?? null) : null;
	const toggleLabel =
		state === "expanded" ? "Collapse sidebar" : "Expand sidebar";

	useEffect(() => {
		setOpenMobile(false);
	}, [pathname, search.filter, search.category, setOpenMobile]);

	return (
		<Sidebar variant="inset" collapsible="icon">
			<SidebarHeader className="group/header relative flex-row items-center gap-1 overflow-hidden px-3 pt-3 pb-4">
				<Link
					to="/vault"
					aria-label="Tessera"
					className="flex min-w-0 items-center gap-3 group-data-[collapsible=icon]:pointer-events-none"
				>
					<VaultMark
						size="sm"
						className="transition-opacity duration-150 group-data-[collapsible=icon]:group-focus-within/header:opacity-0 group-data-[collapsible=icon]:group-hover/header:opacity-0"
					/>
					<Wordmark className="whitespace-nowrap transition-opacity delay-100 duration-200 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:delay-0 group-data-[collapsible=icon]:duration-75" />
				</Link>
				<SidebarTrigger
					aria-label={toggleLabel}
					title={`${toggleLabel} (Ctrl+B)`}
					className="ml-auto size-7 shrink-0 rounded-md text-subtle group-data-[collapsible=icon]:absolute group-data-[collapsible=icon]:left-3 group-data-[collapsible=icon]:opacity-0 group-data-[collapsible=icon]:group-focus-within/header:opacity-100 group-data-[collapsible=icon]:group-hover/header:opacity-100 hover:text-foreground"
				/>
			</SidebarHeader>

			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupContent>
						<SidebarMenu>
							<SidebarNavItem
								label="All items"
								isActive={
									isVaultRoute &&
									!isFavorites &&
									!activeCategoryId
								}
								count={vault.data?.passwords.length}
							>
								<Link to="/vault">
									<LayoutGrid />
									<span>All items</span>
								</Link>
							</SidebarNavItem>
							<SidebarNavItem
								label="Favorites"
								isActive={isFavorites}
								count={
									vault.data
										? listFavoriteEntries(passwords).length
										: undefined
								}
							>
								<Link
									to="/vault"
									search={{ filter: "favorites" }}
								>
									<Star />
									<span>Favorites</span>
								</Link>
							</SidebarNavItem>
							<SidebarNavItem
								label="Needs attention"
								isActive={pathname === "/vault/security"}
								count={
									vault.data &&
									audit.data &&
									buildSecurityReport({
										passwords,
										audit: audit.data,
									}).issueCount
								}
								isWarning
							>
								<Link to="/vault/security">
									<ShieldAlert />
									<span>Needs attention</span>
								</Link>
							</SidebarNavItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>

				{(vault.isPending || !!vault.data?.categories.length) && (
					<CategoryNavGroup
						vault={vault.data}
						activeCategoryId={activeCategoryId}
					/>
				)}

				<SidebarGroup>
					<SidebarGroupLabel className="text-subtle">
						More
					</SidebarGroupLabel>
					<SidebarGroupContent>
						<SidebarMenu>
							<SidebarNavItem
								label="Analytics"
								isActive={pathname === "/vault/analytics"}
							>
								<Link to="/vault/analytics">
									<BarChart3 />
									<span>Analytics</span>
								</Link>
							</SidebarNavItem>
							<SidebarNavItem
								label="Trash"
								isActive={pathname === "/vault/trash"}
							>
								<Link to="/vault/trash">
									<Trash2 />
									<span>Trash</span>
								</Link>
							</SidebarNavItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>

			<SidebarFooter className="gap-1.5">
				<PrivateTimerCard />
				<AutoLockCard lockAtRef={lockAtRef} />
				<NavUser />
			</SidebarFooter>

			<SidebarRail />
		</Sidebar>
	);
};

export { AppSidebar };
