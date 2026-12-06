import { Link } from "@tanstack/react-router";
import { SECURITY_FILTER_KEYS } from "business-logic-secure";
import { Inbox } from "lucide-react";
import { motion } from "motion/react";
import { Fragment } from "react";

import { cn } from "@/lib/utils";

import { FILTER_DETAILS } from "../issueDetails";

const FilterLink: React.FC<{
	issue: (typeof SECURITY_FILTER_KEYS)[number] | undefined;
	label: string;
	count: number | undefined;
	icon: React.ComponentType<{ className?: string }>;
	tone: string;
	isActive: boolean;
}> = ({ issue, label, count, icon: Icon, tone, isActive }) => {
	return (
		<Link
			to="/vault/security"
			search={{ issue }}
			replace
			aria-current={isActive ? "page" : undefined}
			className={cn(
				"relative flex h-9 w-full min-w-0 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors duration-200",
				isActive
					? "text-foreground"
					: "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
			)}
		>
			{isActive && (
				<motion.span
					layoutId="security-filter"
					transition={{ type: "spring", stiffness: 500, damping: 40 }}
					className="absolute inset-0 rounded-lg bg-accent"
				/>
			)}
			<Icon
				className={cn("relative size-4", count ? tone : "text-subtle")}
			/>
			<span className="relative min-w-0 flex-1 truncate font-medium">
				{label}
			</span>
			{count !== undefined && (
				<span className="relative animate-reveal font-mono text-xs text-subtle tabular-nums">
					{count}
				</span>
			)}
		</Link>
	);
};

const SecurityFilters: React.FC<{
	selected: (typeof SECURITY_FILTER_KEYS)[number] | undefined;
	issueCount: number | undefined;
	counts: Record<(typeof SECURITY_FILTER_KEYS)[number], number> | undefined;
}> = ({ selected, issueCount, counts }) => {
	return (
		<nav
			aria-label="Issue types"
			className="-mx-1 grid auto-cols-[minmax(8.5rem,1fr)] grid-flow-col gap-1 overflow-x-auto px-1 md:sticky md:top-0 md:mx-0 md:auto-cols-auto md:grid-flow-row md:self-start md:overflow-visible md:px-0"
		>
			<FilterLink
				issue={undefined}
				label="All issues"
				count={issueCount}
				icon={Inbox}
				tone="text-foreground"
				isActive={!selected}
			/>
			<span className="mx-2 my-1.5 hidden h-px bg-border md:block" />
			{SECURITY_FILTER_KEYS.map((filter) => (
				<Fragment key={filter}>
					{filter === "tidy" && (
						<span className="mx-2 my-1.5 hidden h-px bg-border md:block" />
					)}
					<FilterLink
						issue={filter}
						label={FILTER_DETAILS[filter].label}
						count={counts?.[filter]}
						icon={FILTER_DETAILS[filter].icon}
						tone={FILTER_DETAILS[filter].tone}
						isActive={selected === filter}
					/>
				</Fragment>
			))}
		</nav>
	);
};

export { SecurityFilters };
