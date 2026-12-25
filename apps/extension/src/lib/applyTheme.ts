const applyTheme = (theme: "light" | "dark" | "system") => {
	const prefersDark = matchMedia("(prefers-color-scheme: dark)").matches;
	const systemTheme = prefersDark ? "dark" : "light";
	const resolved = theme === "system" ? systemTheme : theme;
	const root = document.documentElement;

	root.classList.remove("light", "dark");
	root.classList.add(resolved);
	root.style.colorScheme = resolved;
};

export { applyTheme };
