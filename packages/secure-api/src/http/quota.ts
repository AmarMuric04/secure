import { CategoryModel, PasswordEntryModel } from "../db";
import { apiError } from "./errors";

const QUOTAS = {
	passwords: {
		limit: 5_000,
		noun: "passwords",
		count: (userId: string) =>
			PasswordEntryModel.countDocuments({ userId }),
	},
	categories: {
		limit: 200,
		noun: "categories",
		count: (userId: string) => CategoryModel.countDocuments({ userId }),
	},
};

const enforceQuota = async ({
	resource,
	userId,
	adding,
}: {
	resource: keyof typeof QUOTAS;
	userId: string;
	adding: number;
}) => {
	const { limit, noun, count } = QUOTAS[resource];

	if ((await count(userId)) + adding > limit) {
		throw apiError({
			status: 403,
			code: "QUOTA_EXCEEDED",
			message: `A vault can hold up to ${limit.toLocaleString("en-US")} ${noun}`,
		});
	}
};

export { enforceQuota };
