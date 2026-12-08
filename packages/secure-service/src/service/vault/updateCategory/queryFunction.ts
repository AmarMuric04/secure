import { requestApi } from "../../../client";
import { updatedCategorySchema } from "./schema";

const updateCategory = ({
	id,
	...changes
}: {
	id: string;
	encryptionVersion: 2;
	payload?: { encryptedData: string; iv: string; keyEpoch: number };
	order?: number;
	expectedRevision: number;
}) =>
	requestApi({
		method: "PUT",
		path: `/api/vault/categories/${encodeURIComponent(id)}`,
		body: changes,
		schema: updatedCategorySchema,
	});

export { updateCategory };
