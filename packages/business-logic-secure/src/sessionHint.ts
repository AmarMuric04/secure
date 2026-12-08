const SESSION_HINT_KEY = "secure:signed-in";

const readSessionHint = () =>
	window.localStorage.getItem(SESSION_HINT_KEY) === "1";

const writeSessionHint = (isSignedIn: boolean) => {
	if (isSignedIn) {
		window.localStorage.setItem(SESSION_HINT_KEY, "1");

		return;
	}

	window.localStorage.removeItem(SESSION_HINT_KEY);
};

export { readSessionHint, writeSessionHint };
