import reactConfig from "eslint-config-react";
import baseConfig from "eslint-config-base";
import { defineConfig } from "eslint/config";
import globals from "globals";

export default defineConfig([
	...baseConfig,

	...reactConfig,

	{
		languageOptions: {
			globals: { ...globals.browser, React: "readonly", JSX: "readonly" },
			parserOptions: {
				project: "tsconfig.json",
				tsconfigRootDir: import.meta.dirname,
			},
		},
	},
]);
