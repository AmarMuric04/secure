import { describe, expect, test } from "bun:test";

import {
	listMissingWebsites,
	readWebsiteInput,
	suggestWebsite,
} from "../src/service/websiteSuggestions";

describe("website suggestions", () => {
	test("know common services, ignoring notes in brackets", () => {
		expect(suggestWebsite("GitHub (work)")).toEqual({
			domain: "github.com",
			isGuess: false,
		});
		expect(suggestWebsite("Disney+")?.domain).toBe("disneyplus.com");
		expect(suggestWebsite("Twitter")?.domain).toBe("x.com");
	});

	test("use a domain written in the title", () => {
		expect(suggestWebsite("Login for shop.example.co.uk")).toEqual({
			domain: "shop.example.co.uk",
			isGuess: false,
		});
	});

	test("guess one-word names and say so", () => {
		expect(suggestWebsite("Northbank")).toEqual({
			domain: "northbank.com",
			isGuess: true,
		});
	});

	test("leave several unknown words alone", () => {
		expect(suggestWebsite("Home router")).toBeNull();
	});
});

describe("entries missing a website", () => {
	test("skip trashed entries and list known ones first", () => {
		const missing = listMissingWebsites([
			{ title: "Northbank", deletedAt: null },
			{ title: "Home router", deletedAt: null },
			{ title: "Netflix", url: "", deletedAt: null },
			{ title: "GitHub", url: "https://github.com", deletedAt: null },
			{ title: "Old", deletedAt: "2026-01-01T00:00:00.000Z" },
		]);

		expect(missing.map(({ entry }) => entry.title)).toEqual([
			"Netflix",
			"Northbank",
			"Home router",
		]);
	});
});

describe("typed websites", () => {
	test("need a domain with a dot", () => {
		expect(readWebsiteInput(" netflix.com ")).toBe("https://netflix.com/");
		expect(readWebsiteInput("netflix")).toBeNull();
		expect(readWebsiteInput("")).toBeNull();
	});
});
