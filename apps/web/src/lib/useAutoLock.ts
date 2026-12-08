import { useEffect, useRef } from "react";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", "touchstart"];
const RETURN_EVENTS = ["focus", "visibilitychange"];

const useAutoLock = ({
	minutes,
	onLock,
}: {
	minutes: number;
	onLock: () => void;
}) => {
	const lockAtRef = useRef(0);

	useEffect(() => {
		const duration = minutes * 60_000;
		let timeoutId = window.setTimeout(onLock, duration);
		lockAtRef.current = Date.now() + duration;

		const restartTimer = () => {
			window.clearTimeout(timeoutId);
			timeoutId = window.setTimeout(onLock, duration);
			lockAtRef.current = Date.now() + duration;
		};

		const handleActivity = () => {
			if (Date.now() >= lockAtRef.current) {
				onLock();

				return;
			}

			restartTimer();
		};

		const handleReturn = () => {
			if (Date.now() >= lockAtRef.current) {
				onLock();
			}
		};

		const handlePageShow = (event: PageTransitionEvent) => {
			if (event.persisted) {
				onLock();

				return;
			}

			handleReturn();
		};

		for (const eventName of ACTIVITY_EVENTS) {
			window.addEventListener(eventName, handleActivity, {
				passive: true,
			});
		}

		for (const eventName of RETURN_EVENTS) {
			window.addEventListener(eventName, handleReturn);
		}

		window.addEventListener("pageshow", handlePageShow);

		return () => {
			window.clearTimeout(timeoutId);

			for (const eventName of ACTIVITY_EVENTS) {
				window.removeEventListener(eventName, handleActivity);
			}

			for (const eventName of RETURN_EVENTS) {
				window.removeEventListener(eventName, handleReturn);
			}

			window.removeEventListener("pageshow", handlePageShow);
		};
	}, [minutes]);

	return lockAtRef;
};

export { useAutoLock };
