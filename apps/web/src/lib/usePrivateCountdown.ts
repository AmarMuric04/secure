import { secure } from "business-logic-secure";
import { useEffect, useState } from "react";

const usePrivateCountdown = () => {
	const { closesAt, openDurationMs } = secure.vault.usePrivateCategories();

	const [now, setNow] = useState(() => Date.now());

	const secondsLeft =
		closesAt === null ? 0 : Math.max(0, (closesAt - now) / 1_000);
	const elapsedShare =
		closesAt === null
			? 1
			: Math.min(1, 1 - (closesAt - now) / openDurationMs);

	useEffect(() => {
		if (closesAt === null) {
			return;
		}

		setNow(Date.now());
		const intervalId = window.setInterval(() => setNow(Date.now()), 1_000);

		return () => window.clearInterval(intervalId);
	}, [closesAt]);

	return { secondsLeft, elapsedShare };
};

export { usePrivateCountdown };
