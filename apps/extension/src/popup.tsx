import { QueryClientProvider } from "@tanstack/react-query";
import { configureApi, createQueryClient } from "business-logic-secure";
import { MotionConfig } from "motion/react";
import { StrictMode } from "react";
import ReactDOM from "react-dom/client";

import { PopupApp } from "@/components/PopupApp";
import { applyTheme } from "@/lib/applyTheme";
import { sessionTokenStore } from "@/lib/sessionTokenStore";

import "./popup.css";

configureApi({
	baseUrl: import.meta.env.VITE_API_URL,
	client: "extension",
	sessionTokenStore,
});
applyTheme("system");

const queryClient = createQueryClient();
const rootElement = document.getElementById("root");

if (!rootElement) {
	throw new Error("Missing #root element in popup.html");
}

ReactDOM.createRoot(rootElement).render(
	<StrictMode>
		<QueryClientProvider client={queryClient}>
			<MotionConfig reducedMotion="user">
				<PopupApp />
			</MotionConfig>
		</QueryClientProvider>
	</StrictMode>,
);
