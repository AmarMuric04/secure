import type { decryptVault } from "./vaultEntries";

const DAY_MILLISECONDS = 86_400_000;

const DEMO_SELECTED_ENTRY_ID = "demo-github";

const DEMO_CATEGORIES = [
	{ id: "demo-work", name: "Work", order: 0 },
	{ id: "demo-personal", name: "Personal", order: 1 },
	{ id: "demo-finance", name: "Finance", order: 2 },
];

const DEMO_ENTRIES = [
	{
		id: DEMO_SELECTED_ENTRY_ID,
		title: "GitHub",
		username: "octo-dev",
		password: "tq8#Vf2!mZr6@Lw9pXe4",
		passwordStrength: 4,
		url: "https://github.com",
		totp: "JBSWY3DPEHPK3PXP",
		categoryId: "demo-work",
		tags: ["dev"],
		favorite: true,
		ageDays: 140,
		changedDays: 21,
		usedDays: 0,
	},
	{
		id: "demo-figma",
		title: "Figma",
		username: "studio@example.com",
		password: "Granite-Orbit-Lantern-42",
		passwordStrength: 4,
		url: "https://figma.com",
		categoryId: "demo-work",
		tags: [],
		favorite: false,
		ageDays: 210,
		changedDays: 40,
		usedDays: 2,
	},
	{
		id: "demo-northbank",
		title: "Northbank",
		username: "j.doe",
		password: "summer2019",
		passwordStrength: 1,
		url: "https://northbank.example",
		categoryId: "demo-finance",
		tags: [],
		favorite: false,
		ageDays: 900,
		changedDays: 900,
		usedDays: 6,
	},
	{
		id: "demo-router",
		title: "Home router",
		username: "admin",
		password: "summer2019",
		passwordStrength: 1,
		url: "http://192.168.1.1",
		categoryId: "demo-personal",
		tags: ["home"],
		favorite: false,
		ageDays: 700,
		changedDays: 700,
		usedDays: 30,
	},
	{
		id: "demo-netflix",
		title: "Netflix",
		username: "family@example.com",
		password: "Couch!Popcorn7",
		passwordStrength: 4,
		url: "https://netflix.com",
		categoryId: "demo-personal",
		tags: [],
		favorite: true,
		ageDays: 400,
		changedDays: 130,
		usedDays: 1,
	},
	{
		id: "demo-linear",
		title: "Linear",
		username: "jordan@studio.example",
		password: "hW3$kP9^bN6&cR2*",
		passwordStrength: 4,
		url: "https://linear.app",
		categoryId: "demo-work",
		tags: [],
		favorite: false,
		ageDays: 90,
		changedDays: 12,
		usedDays: 0,
	},
	{
		id: "demo-mail",
		title: "Mail",
		username: "jordan@example.com",
		password: "Velvet-Harbor-Quartz-19",
		passwordStrength: 4,
		url: "https://mail.example.com",
		categoryId: "demo-personal",
		tags: [],
		favorite: false,
		ageDays: 1_100,
		changedDays: 60,
		usedDays: 0,
	},
	{
		id: "demo-dropbox",
		title: "Dropbox",
		username: "jordan@example.com",
		password: "x7Rk!2qLm9#Tw4Zs",
		passwordStrength: 4,
		url: "https://dropbox.com",
		categoryId: null,
		tags: [],
		favorite: false,
		ageDays: 320,
		changedDays: 75,
		usedDays: 9,
	},
];

const toIsoDaysAgo = ({ now, days }: { now: number; days: number }) =>
	new Date(now - days * DAY_MILLISECONDS).toISOString();

const buildDemoVault = (now: number) => {
	const createdAt = toIsoDaysAgo({ now, days: 1_200 });
	const passwordCounts = DEMO_ENTRIES.map(
		(entry) =>
			DEMO_ENTRIES.filter(
				(candidate) => candidate.password === entry.password,
			).length,
	);

	return {
		categories: DEMO_CATEGORIES.map((category) => ({
			...category,
			revision: 0,
			encryptionVersion: 2,
			keyEpoch: 0,
			icon: "folder",
			color: "gray",
			isAutoNamed: false,
			isPrivate: false,
			isDefault: false,
			isLocked: false,
			createdAt,
			updatedAt: createdAt,
		})),
		undecryptable: [],
		undecryptableCount: 0,
		layout: {},
		passwords: DEMO_ENTRIES.map(
			({ ageDays, changedDays, usedDays, totp, ...entry }, index) => ({
				...entry,
				revision: 0,
				encryptionVersion: 2,
				keyEpoch: 0,
				totp,
				notes: undefined,
				customFields: undefined,
				passwordHistory: [],
				isCompromised: false,
				requiresPasskey: false,
				isReused: (passwordCounts[index] ?? 0) > 1,
				createdAt: toIsoDaysAgo({ now, days: ageDays }),
				updatedAt: toIsoDaysAgo({ now, days: changedDays }),
				lastUsedAt: toIsoDaysAgo({ now, days: usedDays }),
				passwordChangedAt: toIsoDaysAgo({ now, days: changedDays }),
				deletedAt: null,
			}),
		),
	} satisfies Awaited<ReturnType<typeof decryptVault>>;
};

const buildDemoUser = (now: number) => ({
	id: "demo-user",
	email: "jordan@example.com",
	emailVerified: true,
	name: "Jordan Lee",
	avatarUrl: null,
	authProvider: "credentials" as const,
	mfaEnabled: true,
	hasAuthenticatorApp: false,
	settings: {
		theme: "system" as const,
		autoLockMinutes: 15,
		clearClipboardSeconds: 30,
		showPasswordStrength: true,
		emailOnNewLogin: true,
		emailOnPasswordChange: true,
		emailSecurityAlerts: true,
		defaultView: "list" as const,
		defaultSort: "name" as const,
		showFavicons: false,
		passwordMaxAgeDays: 90,
		requirePasskeyToReveal: false,
		vaultLayout: "list" as const,
		passkeyGraceMinutes: 5,
	},
	createdAt: toIsoDaysAgo({ now, days: 1_200 }),
});

const buildDemoPasskeys = (now: number) => ({
	passkeys: [
		{
			id: "demo-passkey",
			credentialId: "demo-credential",
			transports: ["internal" as const],
			name: "MacBook",
			createdAt: toIsoDaysAgo({ now, days: 400 }),
			lastUsedAt: toIsoDaysAgo({ now, days: 2 }),
		},
	],
});

export {
	DEMO_SELECTED_ENTRY_ID,
	buildDemoPasskeys,
	buildDemoUser,
	buildDemoVault,
};
