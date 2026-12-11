import { useEffect, useState } from "react";

const REVEAL_MS = 10_000;

const useTimedReveal = ({ isDisabled }: { isDisabled: boolean }) => {
	const [isRevealed, setIsRevealed] = useState(false);

	if (isRevealed && isDisabled) {
		setIsRevealed(false);
	}

	useEffect(() => {
		if (!isRevealed) {
			return;
		}

		const timeoutId = window.setTimeout(
			() => setIsRevealed(false),
			REVEAL_MS,
		);

		return () => window.clearTimeout(timeoutId);
	}, [isRevealed]);

	const handleToggle = () => {
		setIsRevealed((wasRevealed) => !wasRevealed);
	};

	const handleToggleMouseDown = (event: React.MouseEvent) => {
		event.preventDefault();
	};

	const handleFieldBlur = (event: React.FocusEvent) => {
		if (
			event.relatedTarget instanceof Node &&
			event.currentTarget.contains(event.relatedTarget)
		) {
			return;
		}

		setIsRevealed(false);
	};

	return {
		isRevealed,
		handleToggle,
		handleToggleMouseDown,
		handleFieldBlur,
	};
};

export { useTimedReveal };
