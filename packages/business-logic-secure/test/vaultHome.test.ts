import { describe, expect, test } from "bun:test";

import {
	buildHomeGrid,
	placeEntries,
	readFolderNaming,
	suggestFolder,
} from "../src/service/vaultHome";

describe("naming a folder", () => {
	test("two streaming sites make Entertainment", () => {
		expect(
			suggestFolder([
				{ title: "Netflix" },
				{ title: "Music", url: "https://open.spotify.com" },
			])?.name,
		).toBe("Entertainment");
	});

	test("the most common kind wins when at least half agree", () => {
		expect(
			suggestFolder([
				{ title: "Steam" },
				{ title: "Epic Games" },
				{ title: "Home router" },
			])?.name,
		).toBe("Games");
	});

	test("a tie or nothing known gives no name", () => {
		expect(
			suggestFolder([{ title: "Netflix" }, { title: "GitHub" }]),
		).toBeNull();
		expect(
			suggestFolder([{ title: "Home router" }, { title: "Gym" }]),
		).toBeNull();
	});

	test("words in the title count", () => {
		expect(
			suggestFolder([{ title: "Raiffeisen bank" }, { title: "Revolut" }])
				?.name,
		).toBe("Finance");
	});

	test("an untouched name follows its entries, a chosen one only gets a hint", () => {
		const entries = [{ title: "Netflix" }, { title: "Hulu" }];

		expect(
			readFolderNaming({
				category: { name: "Games", isAutoNamed: true },
				entries,
			}),
		).toMatchObject({ shouldRename: true, shouldRecommend: false });
		expect(
			readFolderNaming({
				category: { name: "Movies", isAutoNamed: false },
				entries,
			}),
		).toMatchObject({ shouldRename: false, shouldRecommend: true });
		expect(
			readFolderNaming({
				category: { name: "Entertainment", isAutoNamed: false },
				entries,
			}),
		).toMatchObject({ shouldRename: false, shouldRecommend: false });
	});
});

describe("the home grid", () => {
	test("folders hold their entries; empty auto folders disappear", () => {
		const grid = buildHomeGrid({
			categories: [
				{ id: "fun", name: "Entertainment", isAutoNamed: true },
				{ id: "old", name: "Old", isAutoNamed: true },
				{ id: "mine", name: "Mine", isAutoNamed: false },
			],
			entries: [
				{ title: "Netflix", categoryId: "fun" },
				{ title: "Bank", categoryId: null },
				{ title: "Atlas", categoryId: "gone" },
			],
		});

		expect(grid.folders.map(({ category }) => category.id)).toEqual([
			"fun",
			"mine",
		]);
		expect(grid.looseEntries.map(({ title }) => title)).toEqual([
			"Atlas",
			"Bank",
		]);
	});
});

describe("placing entries", () => {
	test("moves only the listed entries and keeps the rest as they were", () => {
		const untouched = { id: "c", categoryId: "games" };

		const placed = placeEntries({
			entries: [
				{ id: "a", categoryId: null },
				{ id: "b", categoryId: "fun" },
				untouched,
			],
			moves: [
				{ id: "a", categoryId: "fun" },
				{ id: "b", categoryId: null },
			],
		});

		expect(placed.map(({ categoryId }) => categoryId)).toEqual([
			"fun",
			null,
			"games",
		]);
		expect(placed[2]).toBe(untouched);
	});
});
