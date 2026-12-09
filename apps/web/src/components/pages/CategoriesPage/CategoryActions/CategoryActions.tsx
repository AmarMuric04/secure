import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";

import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui";

const toDeleteHint = ({
	count,
	isHidden,
}: {
	count: number;
	isHidden: boolean;
}) => {
	if (isHidden) {
		return "Unlock it first";
	}

	if (count > 0) {
		return `Move its ${count} password${count === 1 ? "" : "s"} out first`;
	}

	return null;
};

const CategoryActions: React.FC<{
	count: number;
	isHidden: boolean;
	isDeleting: boolean;
	triggerClassName?: string;
	onEdit: () => void;
	onDelete: () => void;
}> = ({ count, isHidden, isDeleting, triggerClassName, onEdit, onDelete }) => {
	const deleteHint = toDeleteHint({ count, isHidden });

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Category actions"
					isLoading={isDeleting}
					className={triggerClassName}
				>
					<MoreHorizontal />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-52">
				<DropdownMenuItem onClick={onEdit}>
					<Pencil />
					Edit
				</DropdownMenuItem>
				<DropdownMenuItem
					disabled={!!deleteHint}
					onClick={onDelete}
					className="items-start text-destructive focus:text-destructive [&_svg]:mt-0.5 [&_svg]:text-destructive"
				>
					<Trash2 />
					<span>
						Delete
						{deleteHint && (
							<span className="block text-xs text-muted-foreground">
								{deleteHint}
							</span>
						)}
					</span>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
};

export { CategoryActions };
