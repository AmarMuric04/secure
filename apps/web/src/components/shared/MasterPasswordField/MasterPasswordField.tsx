import { ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { PasswordDots, Spinner } from "@/components/ui";
import { useInputSelection } from "@/lib/useInputSelection";
import { useTimedReveal } from "@/lib/useTimedReveal";
import { cn } from "@/lib/utils";

const MasterPasswordField: React.FC<{
	value: string;
	label: string;
	isInvalid: boolean;
	isDisabled: boolean;
	autoFocus?: boolean;
	isSelectedOnInvalid?: boolean;
	submit?: {
		label: string;
		isReady: boolean;
		isBusy: boolean;
		isDone: boolean;
	};
	onChange: (value: string) => void;
	onCapsLockChange: (isOn: boolean) => void;
}> = ({
	value,
	label,
	isInvalid,
	isDisabled,
	autoFocus = false,
	isSelectedOnInvalid = false,
	submit,
	onChange,
	onCapsLockChange,
}) => {
	const inputRef = useRef<HTMLInputElement>(null);
	const [isFocused, setIsFocused] = useState(false);
	const { selection, handleSelect } = useInputSelection();

	const isSubmitLocked = !!submit && (submit.isBusy || submit.isDone);
	const { isRevealed, handleToggle, handleToggleMouseDown, handleFieldBlur } =
		useTimedReveal({ isDisabled: isDisabled || isSubmitLocked });

	useEffect(() => {
		if (!isSelectedOnInvalid || !isInvalid || isDisabled) {
			return;
		}

		inputRef.current?.select();
	}, [isSelectedOnInvalid, isInvalid, isDisabled]);

	const handleClipboard = (event: React.ClipboardEvent) => {
		if (!isRevealed) {
			event.preventDefault();
		}
	};

	const handleKeyUp = (event: React.KeyboardEvent) => {
		onCapsLockChange(event.getModifierState("CapsLock"));
	};

	return (
		<div
			onBlur={handleFieldBlur}
			className="relative w-full transition-transform duration-300 ease-out-quint focus-within:-translate-y-0.5 motion-reduce:transition-none"
		>
			<input
				ref={inputRef}
				aria-label={label}
				placeholder={label}
				autoComplete="off"
				autoCorrect="off"
				autoCapitalize="none"
				autoFocus={autoFocus}
				spellCheck={false}
				disabled={isDisabled}
				value={value}
				onChange={(event) => onChange(event.target.value)}
				onKeyUp={handleKeyUp}
				onFocus={() => setIsFocused(true)}
				onBlur={() => setIsFocused(false)}
				onSelect={handleSelect}
				onCopy={handleClipboard}
				onCut={handleClipboard}
				className={cn(
					"h-14.5 w-full rounded-[18px] bg-card pl-5 font-mono text-[17px] ring-1 ring-input transition-[box-shadow] duration-250 ease-out-quint outline-none placeholder:font-sans placeholder:text-[15px] placeholder:text-subtle focus:ring-2 focus:ring-primary focus:placeholder:opacity-60 disabled:opacity-70",
					submit ? "pr-26" : "pr-14",
					!isRevealed &&
						"text-transparent caret-transparent selection:bg-transparent selection:text-transparent",
					isInvalid &&
						"ring-2 ring-destructive focus:ring-destructive",
				)}
			/>

			{!isRevealed && (
				<PasswordDots
					length={value.length}
					isFocused={isFocused}
					selection={selection}
					size="lg"
					className={cn("left-4", submit ? "right-26" : "right-14")}
				/>
			)}

			<button
				type="button"
				aria-label={isRevealed ? `Hide ${label}` : `Show ${label}`}
				onMouseDown={handleToggleMouseDown}
				onClick={handleToggle}
				className={cn(
					"absolute top-3 grid size-8.5 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground",
					submit ? "right-14.5" : "right-3",
				)}
			>
				{isRevealed ? (
					<EyeOff className="size-4" />
				) : (
					<Eye className="size-4" />
				)}
			</button>

			{submit && (
				<button
					type="submit"
					aria-label={submit.label}
					aria-busy={submit.isBusy}
					disabled={isSubmitLocked || !submit.isReady}
					className={cn(
						"absolute top-1.75 right-1.75 grid size-11 place-items-center overflow-hidden rounded-[13px] transition-[background-color,color,box-shadow,transform] duration-250 ease-out-quint enabled:active:scale-93",
						submit.isReady
							? "bg-foreground text-background enabled:hover:bg-foreground/85"
							: "bg-accent text-subtle",
					)}
				>
					<ArrowRight
						className={cn(
							"col-start-1 row-start-1 size-4 transition-[transform,opacity] duration-300 ease-out-quint",
							isSubmitLocked && "translate-x-6 opacity-0",
						)}
					/>

					{submit.isBusy && (
						<Spinner className="col-start-1 row-start-1 animate-[fade-in_0.2s_ease-out]" />
					)}

					{submit.isDone && (
						<Check className="col-start-1 row-start-1 size-4 motion-safe:animate-[rise-in_0.3s_var(--ease-out-quint)]" />
					)}
				</button>
			)}
		</div>
	);
};

export { MasterPasswordField };
