import { describe, expect, test } from "bun:test";

import {
	hidePrivateEntries,
	listHiddenEntries,
} from "../src/service/privateCategories";

const categories = [
	{ id: "bank", isPrivate: true },
	{ id: "games", isPrivate: false },
];
const passwords = [
	{ id: "a", categoryId: "bank" },
	{ id: "b", categoryId: "games" },
	{ id: "c", categoryId: null },
];

describe("private categories", () => {
	test("hides entries filed in a private category", () => {
		const vault = hidePrivateEntries({ categories, passwords });

		expect(vault.passwords.map((entry) => entry.id)).toEqual(["b", "c"]);
		expect(vault.categories).toEqual(categories);
	});

	test("returns the same vault when nothing is private", () => {
		const vault = {
			categories: [{ id: "games", isPrivate: false }],
			passwords,
		};

		expect(hidePrivateEntries(vault)).toBe(vault);
	});

	test("lists the entries a private category hides", () => {
		const hidden = listHiddenEntries({ categories, passwords });

		expect(hidden.map((entry) => entry.id)).toEqual(["a"]);
	});
});
