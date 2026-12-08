import { requestApi } from "../../../client";
import { createdCategorySchema } from "./schema";

const createCategory = (category: {
	id: string;
	encryptionVersion: 2;
	encryptedData: string;
	iv: string;
	keyEpoch: number;
}) =>
	requestApi({
		method: "POST",
		path: "/api/vault/categories",
		body: category,
		schema: createdCategorySchema,
	});

export { createCategory };
