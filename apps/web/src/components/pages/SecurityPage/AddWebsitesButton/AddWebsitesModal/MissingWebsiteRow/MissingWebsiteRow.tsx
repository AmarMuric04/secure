import { Checkbox, Input } from "@/components/ui";
import { cn } from "@/lib/utils";

const MissingWebsiteRow: React.FC<{
	title: string;
	username?: string;
	value: string;
	isIncluded: boolean;
	isGuess: boolean;
	isValid: boolean;
	isDisabled: boolean;
	onValueChange: (value: string) => void;
	onIncludedChange: (isIncluded: boolean) => void;
}> = ({
	title,
	username,
	value,
	isIncluded,
	isGuess,
	isValid,
	isDisabled,
	onValueChange,
	onIncludedChange,
}) => {
	const handleValueChange = (event: React.ChangeEvent<HTMLInputElement>) =>
		onValueChange(event.target.value);

	const handleIncludedChange = (checked: boolean | "indeterminate") =>
		onIncludedChange(checked === true);

	return (
		<li className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 py-3 sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)]">
			<Checkbox
				checked={isIncluded}
				disabled={isDisabled || !isValid}
				aria-label={`Save a website for ${title}`}
				onCheckedChange={handleIncludedChange}
			/>

			<div className="min-w-0">
				<p className="truncate text-sm font-medium">{title}</p>
				<p className="truncate text-xs text-muted-foreground">
					{username || "No username"}
				</p>
			</div>

			<div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
				<Input
					value={value}
					placeholder="example.com"
					spellCheck={false}
					autoCapitalize="none"
					autoCorrect="off"
					aria-label={`Website for ${title}`}
					aria-invalid={value !== "" && !isValid}
					disabled={isDisabled}
					onChange={handleValueChange}
				/>
				<span
					className={cn(
						"w-12 shrink-0 text-xs text-warning",
						!isGuess && "invisible",
					)}
				>
					Guess
				</span>
			</div>
		</li>
	);
};

export { MissingWebsiteRow };
