import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

const readApiOrigin = (mode: string) => {
	const { VITE_API_URL } = loadEnv(mode, process.cwd(), "");

	if (!VITE_API_URL) {
		throw new Error("Set VITE_API_URL in apps/extension/.env.local");
	}

	return new URL(VITE_API_URL).origin;
};

const emitManifest = (apiOrigin: string): Plugin => ({
	name: "emit-manifest",
	generateBundle() {
		this.emitFile({
			type: "asset",
			fileName: "manifest.json",
			source: JSON.stringify(
				{
					manifest_version: 3,
					name: "Tessera",
					version: "0.1.0",
					description:
						"Search and copy passwords from your Tessera vault.",
					icons: { 128: "icon.png" },
					action: {
						default_popup: "popup.html",
						default_icon: { 128: "icon.png" },
					},
					background: {
						service_worker: "background.js",
						type: "module",
					},
					permissions: ["storage", "offscreen", "clipboardWrite"],
					host_permissions: [`${apiOrigin}/*`],
					content_security_policy: {
						extension_pages: "script-src 'self'; object-src 'self'",
					},
				},
				null,
				"\t",
			),
		});
	},
});

export default defineConfig(({ mode }) => ({
	plugins: [
		tsconfigPaths(),
		react(),
		tailwindcss(),
		emitManifest(readApiOrigin(mode)),
	],
	build: {
		rollupOptions: {
			input: {
				popup: "popup.html",
				offscreen: "offscreen.html",
				background: "src/background.ts",
			},
			output: {
				entryFileNames: (chunk) =>
					chunk.name === "background"
						? "background.js"
						: "assets/[name]-[hash].js",
			},
		},
	},
}));
