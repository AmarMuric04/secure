const TOKEN_KEY = "sessionToken";

const sessionTokenStore = {
	read: async () => {
		const stored = await chrome.storage.local.get(TOKEN_KEY);
		const token: unknown = stored[TOKEN_KEY];

		return typeof token === "string" ? token : null;
	},
	write: async (token: string | null) => {
		if (token === null) {
			await chrome.storage.local.remove(TOKEN_KEY);

			return;
		}

		await chrome.storage.local.set({ [TOKEN_KEY]: token });
	},
};

export { sessionTokenStore };
