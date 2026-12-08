import { requestApi } from "../../../client";
import { updatedEntrySchema } from "./schema";

const updatePasswordEntry = ({
	id,
	...entry
}: {
	id: string;
	encryptionVersion: 2;
	encryptedData: string;
	iv: string;
	keyEpoch: number;
	categoryId: string | null;
	expectedRevision: number;
}) =>
	requestApi({
		method: "PUT",
		path: `/api/vault/passwords/${encodeURIComponent(id)}`,
		body: entry,
		schema: updatedEntrySchema,
	});

export { updatePasswordEntry };
