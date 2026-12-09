import { Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";

import { AnimatedCount } from "@/components/shared/AnimatedCount";
import { VaultSearchInput } from "@/components/shared/VaultSearchInput";
import { Button } from "@/components/ui";

import { LayoutToggle } from "../../LayoutToggle";

const HomeHeader: React.FC<{
	title: string;
	count: number | null;
	query: string;
	onQueryChange: (query: string) => void;
}> = ({ title, count, query, onQueryChange }) => {
	return (
		<div className="px-4 pt-4 pb-5 sm:px-6 sm:pt-5">
			<div className="mb-3.5 flex items-center gap-2.5">
				<h1 className="truncate text-[1.375rem] leading-tight font-medium tracking-[-0.03em]">
					{title}
				</h1>
				{count !== null && (
					<AnimatedCount
						value={count}
						className="animate-reveal text-subtle"
					/>
				)}
				<span className="ml-auto flex items-center gap-1">
					<LayoutToggle layout="home" />
				</span>
				<Button asChild size="sm" className="rounded-lg">
					<Link to="/vault/new">
						<Plus />
						New
					</Link>
				</Button>
			</div>
			<VaultSearchInput
				value={query}
				placeholder="Search vault"
				onChange={onQueryChange}
				className="max-w-md"
			/>
		</div>
	);
};

export { HomeHeader };
