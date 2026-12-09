import type { decryptVault } from "business-logic-secure";
import { Check, Ellipsis } from "lucide-react";

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui";

const HomeTileMenu: React.FC<{
	title: string;
	categoryId: string | null;
	categories: Awaited<ReturnType<typeof decryptVault>>["categories"];
	onMove: (categoryId: string | null) => void;
}> = ({ title, categoryId, categories, onMove }) => {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger
				aria-label={`Move ${title}`}
				className="absolute -top-1 -right-1 grid size-6 place-items-center rounded-full bg-popover text-muted-foreground opacity-0 shadow-pop transition-opacity group-hover/tile:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100"
			>
				<Ellipsis className="size-3.5" />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="rounded-xl">
				<DropdownMenuLabel>Move to</DropdownMenuLabel>
				{categories.map((category) => (
					<DropdownMenuItem
						key={category.id}
						disabled={category.id === categoryId}
						onClick={() => onMove(category.id)}
					>
						<span className="flex-1 truncate">{category.name}</span>
						{category.id === categoryId && (
							<Check className="ml-2 size-4" />
						)}
					</DropdownMenuItem>
				))}
				<DropdownMenuSeparator />
				<DropdownMenuItem
					disabled={categoryId === null}
					onClick={() => onMove(null)}
				>
					No folder
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};

export { HomeTileMenu };
