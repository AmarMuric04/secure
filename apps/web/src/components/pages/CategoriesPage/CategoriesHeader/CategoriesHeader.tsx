import { Plus } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { VaultSearchInput } from "@/components/shared/VaultSearchInput";
import { Button } from "@/components/ui";

const CategoriesHeader: React.FC<{
	summary: { categoryCount: number; filedCount: number } | null;
	isPending: boolean;
	searchQuery: string;
	onSearchChange: (query: string) => void;
	onCreate: () => void;
}> = ({ summary, isPending, searchQuery, onSearchChange, onCreate }) => {
	const description = summary ? (
		<span className="block animate-reveal">
			{summary.filedCount} password{summary.filedCount === 1 ? "" : "s"}{" "}
			filed in {summary.categoryCount}{" "}
			{summary.categoryCount === 1 ? "category" : "categories"}
		</span>
	) : (
		"Group your logins so they are easy to find"
	);

	return (
		<PageHeader
			title="Categories"
			description={description}
			pendingDescription={
				isPending
					? {
							label: "Loading category summary",
							placeholder: "24 passwords filed in 6 categories",
						}
					: undefined
			}
			actions={
				<>
					<VaultSearchInput
						value={searchQuery}
						placeholder="Search categories"
						onChange={onSearchChange}
						className="w-56 min-w-0"
					/>
					<Button onClick={onCreate}>
						<Plus />
						New category
					</Button>
				</>
			}
		/>
	);
};

export { CategoriesHeader };
