import { describe, expect, test } from "bun:test";

import { suggestCategories } from "../src/service/vaultOrganise";

const toEntry = ({
	id,
	title,
	url,
	categoryId = null,
	deletedAt = null,
}: {
	id: string;
	title: string;
	url?: string;
	categoryId?: string | null;
	deletedAt?: string | null;
}) => ({ id, title, url, categoryId, deletedAt });

describe("suggesting categories", () => {
	test("groups uncategorised entries by their site and reuses a category with the same name", () => {
		const { groups, unmatched } = suggestCategories({
			entries: [
				toEntry({ id: "netflix", title: "Netflix" }),
				toEntry({
					id: "music",
					title: "Music",
					url: "https://open.spotify.com",
				}),
				toEntry({ id: "bank", title: "Raiffeisen bank" }),
				toEntry({ id: "notes", title: "Grandma's wifi" }),
			],
			categories: [{ id: "finance", name: " finance " }],
		});

		expect(
			groups.map(({ name, existingId, entries }) => ({
				name,
				existingId,
				ids: entries.map(({ id }) => id),
			})),
		).toEqual([
			{
				name: "Entertainment",
				existingId: null,
				ids: ["music", "netflix"],
			},
			{ name: "Finance", existingId: "finance", ids: ["bank"] },
		]);
		expect(unmatched.map(({ id }) => id)).toEqual(["notes"]);
	});

	test("skips filed and trashed entries but picks up ones in a deleted category", () => {
		const { groups, unmatched } = suggestCategories({
			entries: [
				toEntry({ id: "filed", title: "Netflix", categoryId: "fun" }),
				toEntry({
					id: "trashed",
					title: "Spotify",
					deletedAt: "2026-12-01T00:00:00.000Z",
				}),
				toEntry({ id: "orphan", title: "Hulu", categoryId: "gone" }),
			],
			categories: [{ id: "fun", name: "Fun" }],
		});

		expect(
			groups.flatMap(({ entries }) => entries.map(({ id }) => id)),
		).toEqual(["orphan"]);
		expect(unmatched).toEqual([]);
	});
});
