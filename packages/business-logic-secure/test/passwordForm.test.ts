import { describe, expect, test } from "bun:test";

import {
	toPasswordEntryFields,
	toPasswordFormValues,
	toUpdatedEntry,
} from "../src/service/passwordForm";

const LOADED = {
	id: "a".repeat(24),
	revision: 1,
	title: "Mail",
	username: "me@example.com",
	password: "correct horse battery staple",
	categoryId: null,
	tags: ["work"],
	favorite: false,
	isCompromised: false,
};

const loadedFields = toPasswordEntryFields(toPasswordFormValues(LOADED));

describe("saving the edit form", () => {
	test("keeps a star set elsewhere after the form opened", () => {
		const latest = { ...LOADED, revision: 2, favorite: true };
		const updated = toUpdatedEntry({
			entry: latest,
			fields: { ...loadedFields, title: "Mail (work)" },
			loadedFields,
			now: 0,
		});

		expect(updated.favorite).toBe(true);
		expect(updated.title).toBe("Mail (work)");
		expect(updated.revision).toBe(2);
	});

	test("a star changed in the form wins", () => {
		const latest = { ...LOADED, revision: 2, favorite: true };
		const updated = toUpdatedEntry({
			entry: latest,
			fields: { ...loadedFields, favorite: false, tags: [] },
			loadedFields: { ...loadedFields, favorite: true },
			now: 0,
		});

		expect(updated.favorite).toBe(false);
		expect(updated.tags).toEqual([]);
	});

	test("tags and category changed elsewhere stay when the form leaves them", () => {
		const latest = {
			...LOADED,
			revision: 2,
			tags: ["work", "mail"],
			categoryId: "b".repeat(24),
		};
		const updated = toUpdatedEntry({
			entry: latest,
			fields: loadedFields,
			loadedFields,
			now: 0,
		});

		expect(updated.tags).toEqual(["work", "mail"]);
		expect(updated.categoryId).toBe("b".repeat(24));
	});
});
