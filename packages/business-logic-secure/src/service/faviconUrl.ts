const toFaviconUrl = (domain: string) =>
	`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`;

const readUrlDomain = (url: string) => {
	try {
		return new URL(url.includes("://") ? url : `https://${url}`).hostname;
	} catch {
		return null;
	}
};

const toDomainWithParents = (domain: string) => {
	const labels = domain.split(".");
	const topLevel = labels.at(-1) ?? "";

	if (labels.length < 3 || !/^[a-z]+$/u.test(topLevel)) {
		return [domain];
	}

	return labels
		.slice(0, -1)
		.map((_label, index) => labels.slice(index).join("."));
};

const toFaviconUrls = (url: string | undefined) => {
	const trimmedUrl = url?.trim();
	const domain = trimmedUrl ? readUrlDomain(trimmedUrl) : null;

	return domain ? toDomainWithParents(domain).map(toFaviconUrl) : [];
};

export { toFaviconUrls };
