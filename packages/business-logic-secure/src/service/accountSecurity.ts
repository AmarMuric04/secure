const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BROWSERS = [
	{ pattern: /Edg\//, name: "Edge" },
	{ pattern: /OPR\/|Opera/, name: "Opera" },
	{ pattern: /Firefox\//, name: "Firefox" },
	{ pattern: /Chrome\//, name: "Chrome" },
	{ pattern: /Safari\//, name: "Safari" },
];

const PLATFORMS = [
	{ pattern: /iPhone|iPad/, name: "iOS" },
	{ pattern: /Android/, name: "Android" },
	{ pattern: /Windows/, name: "Windows" },
	{ pattern: /Mac OS X|Macintosh/, name: "macOS" },
	{ pattern: /CrOS/, name: "ChromeOS" },
	{ pattern: /Linux/, name: "Linux" },
];

const readBrowserLabel = (userAgent: string | null) => {
	if (!userAgent) {
		return "Unknown device";
	}

	const browser = BROWSERS.find(({ pattern }) => pattern.test(userAgent));
	const platform = PLATFORMS.find(({ pattern }) => pattern.test(userAgent));

	if (!browser && !platform) {
		return "Unknown device";
	}

	return [browser?.name ?? "Browser", platform?.name]
		.filter(Boolean)
		.join(" on ");
};

const readDeviceLabel = ({
	userAgent,
	client,
}: {
	userAgent: string | null;
	client: "web" | "extension";
}) =>
	client === "extension"
		? `Browser extension · ${readBrowserLabel(userAgent)}`
		: readBrowserLabel(userAgent);

const isEmailAddress = (value: string) => EMAIL_PATTERN.test(value.trim());

const areChecksMet = (checks: { isMet: boolean }[]) =>
	checks.every((check) => check.isMet);

export { areChecksMet, isEmailAddress, readDeviceLabel };
