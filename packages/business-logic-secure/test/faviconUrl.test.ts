import { describe, expect, test } from "bun:test";

import { toFaviconUrls } from "../src/service/faviconUrl";

const readDomains = (url?: string) =>
	toFaviconUrls(url).map(
		(faviconUrl) => new URL(faviconUrl).searchParams.get("domain") ?? "",
	);

describe("favicon urls", () => {
	test("a subdomain falls back to its parent domains", () => {
		expect(readDomains("https://cloud.mongodb.com/v2#/org")).toEqual([
			"cloud.mongodb.com",
			"mongodb.com",
		]);
	});

	test("a plain domain asks once", () => {
		expect(readDomains("mongodb.com")).toEqual(["mongodb.com"]);
	});

	test("an IP address is never split", () => {
		expect(readDomains("http://192.168.1.1:8080")).toEqual(["192.168.1.1"]);
	});

	test("a single-label host asks once", () => {
		expect(readDomains("http://localhost:3000")).toEqual(["localhost"]);
	});

	test("no url or a broken url gives nothing", () => {
		expect(readDomains()).toEqual([]);
		expect(readDomains("  ")).toEqual([]);
		expect(readDomains("https://exa mple.com")).toEqual([]);
	});
});
