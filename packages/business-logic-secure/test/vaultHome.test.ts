import { describe, expect, test } from "bun:test";

import {
	buildHomeGrid,
	narrowHomeGrid,
	placeEntries,
	placeTile,
	previewHomeGrid,
	readFolderNaming,
	suggestFolder,
	toFolderPages,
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
	test("folders hold their entries; empty auto folders disappear unless private", () => {
		const grid = buildHomeGrid({
			categories: [
				{
					id: "fun",
					name: "Entertainment",
					isAutoNamed: true,
					isPrivate: false,
				},
				{ id: "old", name: "Old", isAutoNamed: true, isPrivate: false },
				{
					id: "bank",
					name: "Bank",
					isAutoNamed: true,
					isPrivate: true,
				},
				{
					id: "mine",
					name: "Mine",
					isAutoNamed: false,
					isPrivate: false,
				},
			],
			entries: [
				{ id: "n", title: "Netflix", categoryId: "fun" },
				{ id: "b", title: "Bank", categoryId: null },
				{ id: "a", title: "Atlas", categoryId: "gone" },
			],
			layout: {},
		});

		expect(grid.folders.map(({ category }) => category.id)).toEqual([
			"bank",
			"fun",
			"mine",
		]);
		expect(grid.tiles.map(({ id }) => id)).toEqual([
			"bank",
			"fun",
			"mine",
			"a",
			"b",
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

describe("arranging the home grid", () => {
	const categories = [
		{ id: "games", name: "Games", isAutoNamed: false, isPrivate: false },
		{ id: "work", name: "Work", isAutoNamed: false, isPrivate: false },
	];
	const entries = [
		{ id: "steam", title: "Steam", categoryId: "games" },
		{ id: "epic", title: "Epic", categoryId: "games" },
		{ id: "bank", title: "Bank", categoryId: null },
		{ id: "atlas", title: "Atlas", categoryId: null },
	];

	test("a saved order wins and anything new goes after it", () => {
		const grid = buildHomeGrid({
			categories,
			entries,
			layout: { root: ["bank", "work"], games: ["steam"] },
		});

		expect(grid.tiles.map(({ id }) => id)).toEqual([
			"bank",
			"work",
			"games",
			"atlas",
		]);
		expect(grid.folders[0]?.entries.map(({ id }) => id)).toEqual([
			"steam",
			"epic",
		]);
	});

	test("a tile lands before or after its target", () => {
		expect(
			placeTile({
				ids: ["a", "b", "c"],
				id: "c",
				targetId: "a",
				side: "before",
			}),
		).toEqual(["c", "a", "b"]);
		expect(
			placeTile({
				ids: ["a", "b", "c"],
				id: "a",
				targetId: "b",
				side: "after",
			}),
		).toEqual(["b", "a", "c"]);
		expect(
			placeTile({ ids: ["a"], id: "z", targetId: "a", side: "after" }),
		).toEqual(["a", "z"]);
	});
});

describe("searching the home grid", () => {
	const grid = buildHomeGrid({
		categories: [
			{
				id: "games",
				name: "Games",
				isAutoNamed: false,
				isPrivate: false,
			},
			{ id: "work", name: "Work", isAutoNamed: false, isPrivate: false },
		],
		entries: [
			{ id: "steam", title: "Steam", categoryId: "games" },
			{ id: "epic", title: "Epic", categoryId: "games" },
			{ id: "slack", title: "Slack", categoryId: "work" },
			{ id: "bank", title: "Bank", categoryId: null },
			{ id: "stripe", title: "Stripe", categoryId: null },
		],
		layout: {},
	});

	test("matches come first, then every folder, the unmatched ones dimmed", () => {
		const narrowed = narrowHomeGrid({
			grid,
			query: "st",
			matchingIds: new Set(["steam", "stripe"]),
		});

		expect(narrowed.tiles.map(({ id }) => id)).toEqual([
			"stripe",
			"games",
			"work",
		]);
		expect([...narrowed.dimmedIds]).toEqual(["work"]);
		expect(narrowed.folders.map(({ entries }) => entries.length)).toEqual([
			1, 1,
		]);
	});

	test("a folder whose name matches keeps everything in it", () => {
		const narrowed = narrowHomeGrid({
			grid,
			query: "gam",
			matchingIds: new Set(),
		});

		expect(narrowed.dimmedIds.has("games")).toBe(false);
		expect(narrowed.folders[0]?.entries.map(({ id }) => id)).toEqual([
			"epic",
			"steam",
		]);
	});
});

describe("previewing a drag", () => {
	const entries = [
		{ id: "steam", title: "Steam", categoryId: "games" },
		{ id: "epic", title: "Epic", categoryId: "games" },
		{ id: "bank", title: "Bank", categoryId: null },
		{ id: "atlas", title: "Atlas", categoryId: null },
	];
	const grid = buildHomeGrid({
		categories: [
			{
				id: "games",
				name: "Games",
				isAutoNamed: false,
				isPrivate: false,
			},
		],
		entries,
		layout: {},
	});

	test("the grid makes room where the tile will land", () => {
		const preview = previewHomeGrid({
			grid,
			entries,
			activeId: "bank",
			placement: { targetId: "games", side: "before" },
		});

		expect(preview.tiles.map(({ id }) => id)).toEqual([
			"bank",
			"games",
			"atlas",
		]);
	});

	test("an entry dragged out of a folder gets a spot on the grid", () => {
		const preview = previewHomeGrid({
			grid,
			entries,
			activeId: "steam",
			placement: { targetId: "atlas", side: "after" },
		});

		expect(preview.tiles.map(({ id }) => id)).toEqual([
			"games",
			"atlas",
			"steam",
			"bank",
		]);
	});

	test("inside a folder only that folder moves", () => {
		const preview = previewHomeGrid({
			grid,
			entries,
			activeId: "steam",
			placement: { targetId: "epic", side: "before" },
		});

		expect(preview.folders[0]?.entries.map(({ id }) => id)).toEqual([
			"steam",
			"epic",
		]);
		expect(preview.tiles).toBe(grid.tiles);
	});
});

describe("folder pages", () => {
	test("splits a folder into pages of nine", () => {
		const items = [...Array.from({ length: 20 }).keys()];

		expect(toFolderPages(items).map((page) => page.length)).toEqual([
			9, 9, 2,
		]);
	});

	test("an empty folder still has one page", () => {
		expect(toFolderPages([])).toEqual([[]]);
	});
});
