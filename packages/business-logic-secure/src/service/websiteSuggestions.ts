import { toWebsiteLink } from "./passwordForm";

const KNOWN_SITES: Record<string, string> = {
	adobe: "adobe.com",
	airbnb: "airbnb.com",
	aliexpress: "aliexpress.com",
	amazon: "amazon.com",
	apple: "apple.com",
	appleid: "appleid.apple.com",
	atlassian: "atlassian.com",
	battlenet: "battle.net",
	binance: "binance.com",
	bitbucket: "bitbucket.org",
	bitwarden: "bitwarden.com",
	blizzard: "battle.net",
	booking: "booking.com",
	canva: "canva.com",
	chatgpt: "chatgpt.com",
	claude: "claude.ai",
	cloudflare: "cloudflare.com",
	coinbase: "coinbase.com",
	confluence: "atlassian.com",
	discord: "discord.com",
	disney: "disneyplus.com",
	disneyplus: "disneyplus.com",
	docker: "docker.com",
	dropbox: "dropbox.com",
	ea: "ea.com",
	ebay: "ebay.com",
	epic: "epicgames.com",
	epicgames: "epicgames.com",
	etsy: "etsy.com",
	expedia: "expedia.com",
	facebook: "facebook.com",
	figma: "figma.com",
	github: "github.com",
	gitlab: "gitlab.com",
	gmail: "mail.google.com",
	godaddy: "godaddy.com",
	google: "accounts.google.com",
	hbo: "max.com",
	hbomax: "max.com",
	heroku: "heroku.com",
	hulu: "hulu.com",
	icloud: "icloud.com",
	instagram: "instagram.com",
	jira: "atlassian.com",
	kraken: "kraken.com",
	lastpass: "lastpass.com",
	linear: "linear.app",
	linkedin: "linkedin.com",
	max: "max.com",
	medium: "medium.com",
	messenger: "messenger.com",
	microsoft: "account.microsoft.com",
	miro: "miro.com",
	mongodb: "cloud.mongodb.com",
	namecheap: "namecheap.com",
	netflix: "netflix.com",
	netlify: "netlify.com",
	nintendo: "nintendo.com",
	notion: "notion.so",
	npm: "npmjs.com",
	office: "office.com",
	office365: "office.com",
	onedrive: "onedrive.live.com",
	openai: "openai.com",
	origin: "ea.com",
	outlook: "outlook.live.com",
	patreon: "patreon.com",
	paypal: "paypal.com",
	pinterest: "pinterest.com",
	playstation: "playstation.com",
	primevideo: "primevideo.com",
	proton: "proton.me",
	protonmail: "proton.me",
	psn: "playstation.com",
	quora: "quora.com",
	reddit: "reddit.com",
	revolut: "revolut.com",
	riot: "riotgames.com",
	riotgames: "riotgames.com",
	roblox: "roblox.com",
	shopify: "shopify.com",
	signal: "signal.org",
	skype: "skype.com",
	slack: "slack.com",
	snapchat: "snapchat.com",
	soundcloud: "soundcloud.com",
	spotify: "spotify.com",
	stackoverflow: "stackoverflow.com",
	steam: "store.steampowered.com",
	stripe: "stripe.com",
	telegram: "telegram.org",
	threads: "threads.net",
	tiktok: "tiktok.com",
	trello: "trello.com",
	twitch: "twitch.tv",
	twitter: "x.com",
	uber: "uber.com",
	ubisoft: "ubisoft.com",
	vercel: "vercel.com",
	vimeo: "vimeo.com",
	whatsapp: "whatsapp.com",
	wise: "wise.com",
	wordpress: "wordpress.com",
	x: "x.com",
	xbox: "xbox.com",
	yahoo: "yahoo.com",
	youtube: "youtube.com",
	zoom: "zoom.us",
};
const IGNORED_WORDS = new Set([
	"account",
	"accounts",
	"app",
	"login",
	"main",
	"old",
	"password",
	"personal",
	"private",
	"signin",
	"site",
	"web",
	"website",
	"work",
]);
const DOMAIN_PATTERN = /[a-z\d-]+(?:\.[a-z\d-]+)*\.[a-z]{2,}/i;

const toNameWords = (title: string) =>
	title
		.toLowerCase()
		.normalize("NFKD")
		.replaceAll(/[̀-ͯ]/g, "")
		.replaceAll(/\(.*?\)/g, " ")
		.split(/[^a-z\d+]+/)
		.map((word) => word.replaceAll("+", "plus"))
		.filter((word) => word && !IGNORED_WORDS.has(word));

const suggestWebsite = (title: string) => {
	const domainInTitle = DOMAIN_PATTERN.exec(title)?.[0];

	if (domainInTitle) {
		return {
			domain: domainInTitle.toLowerCase(),
			isGuess: false,
		};
	}

	const words = toNameWords(title);
	const known =
		KNOWN_SITES[words.join("")] ??
		(words[0] ? KNOWN_SITES[words[0]] : undefined);

	if (known) {
		return { domain: known, isGuess: false };
	}

	if (words.length !== 1 || !words[0] || words[0].length < 3) {
		return null;
	}

	return { domain: `${words[0]}.com`, isGuess: true };
};

const readWebsiteInput = (value: string) => {
	const website = toWebsiteLink(value.trim());

	return website?.hostname.includes(".") ? website.href : null;
};

const listMissingWebsites = <
	Entry extends { title: string; url?: string; deletedAt: string | null },
>(
	passwords: Entry[],
) =>
	passwords
		.filter((entry) => !entry.deletedAt && !toWebsiteLink(entry.url))
		.map((entry) => ({ entry, suggestion: suggestWebsite(entry.title) }))
		.toSorted(
			($first, $second) =>
				Number($first.suggestion?.isGuess ?? 2) -
					Number($second.suggestion?.isGuess ?? 2) ||
				$first.entry.title.localeCompare($second.entry.title),
		);

export { listMissingWebsites, readWebsiteInput, suggestWebsite };
