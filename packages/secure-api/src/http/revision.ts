const matchRevision = (expectedRevision: number | undefined) => {
	if (expectedRevision === undefined) {
		return {};
	}

	return expectedRevision === 0
		? { revision: { $in: [0, null] } }
		: { revision: expectedRevision };
};

export { matchRevision };
