import devServer from "@hono/vite-dev-server";
import dns from "node:dns";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import tsconfigPaths from "vite-tsconfig-paths";

const APP_BACKGROUND = "#0f100f";

export default defineConfig(({ mode }) => {
	Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

	dns.setServers([...dns.getServers(), "1.1.1.1", "8.8.8.8"]);

	return {
		plugins: [
			tsconfigPaths(),
			tanstackRouter({
				autoCodeSplitting: true,
				target: "react",
			}),
			react(),
			tailwindcss(),
			VitePWA({
				registerType: "prompt",
				injectRegister: false,
				manifest: {
					name: "Tessera",
					short_name: "Tessera",
					description:
						"A password manager that encrypts every entry in your browser before anything is uploaded.",
					start_url: "/vault",
					scope: "/",
					display: "standalone",
					theme_color: APP_BACKGROUND,
					background_color: APP_BACKGROUND,
					icons: [
						{
							src: "/pwa-192x192.png",
							sizes: "192x192",
							type: "image/png",
						},
						{
							src: "/pwa-512x512.png",
							sizes: "512x512",
							type: "image/png",
						},
						{
							src: "/maskable-512x512.png",
							sizes: "512x512",
							type: "image/png",
							purpose: "maskable",
						},
					],
				},
				workbox: {
					globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
					navigateFallback: "/index.html",
					navigateFallbackDenylist: [/^\/api(\/|$)/],
					cleanupOutdatedCaches: true,
				},
			}),
			devServer({
				entry: "../../packages/secure-api/src/index.ts",
				export: "app",
				exclude: [/^(?!\/api(\/|$)).*/],
				injectClientScript: false,
			}),
		],
		server: { port: 5_179, strictPort: true },
	};
});
