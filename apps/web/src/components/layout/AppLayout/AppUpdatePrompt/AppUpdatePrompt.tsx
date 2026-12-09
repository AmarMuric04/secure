import { useRef } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

import { useToast } from "@/components/ui";

const UPDATE_CHECK_INTERVAL_MS = 60 * 60_000;

const scheduleUpdateChecks = (
	_scriptUrl: string,
	$registration: ServiceWorkerRegistration | undefined,
) => {
	if (!$registration) {
		return;
	}

	window.setInterval(() => {
		if (navigator.onLine) {
			void $registration.update();
		}
	}, UPDATE_CHECK_INTERVAL_MS);
};

const AppUpdatePrompt: React.FC = () => {
	const { addToast } = useToast();
	const reloadStateRef = useRef<"idle" | "requested" | "ready">("idle");

	const handleNeedReload = () => {
		if (reloadStateRef.current === "requested") {
			window.location.reload();

			return;
		}

		reloadStateRef.current = "ready";
	};

	const { updateServiceWorker } = useRegisterSW({
		onRegisteredSW: scheduleUpdateChecks,
		onNeedReload: handleNeedReload,
		onNeedRefresh: () => handleNeedRefresh(),
	});

	const handleReload = () => {
		if (reloadStateRef.current === "ready") {
			window.location.reload();

			return;
		}

		reloadStateRef.current = "requested";
		void updateServiceWorker();
	};

	const handleNeedRefresh = () => {
		addToast({
			type: "info",
			title: "A new version is ready",
			message: "Reloading locks your vault.",
			duration: 0,
			action: { label: "Reload", onClick: handleReload },
		});
	};

	return null;
};

export { AppUpdatePrompt };
