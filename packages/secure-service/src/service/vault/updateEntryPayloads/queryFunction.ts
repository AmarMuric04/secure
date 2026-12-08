import { requestApi } from "../../../client";
import { updatedPayloadsSchema } from "./schema";

const updateEntryPayloads = (
	changes: {
		id: string;
		expectedRevision: number;
		encryptedData: string;
		iv: string;
	}[],
) =>
	requestApi({
		method: "PATCH",
		path: "/api/vault/passwords/payload",
		body: { changes },
		schema: updatedPayloadsSchema,
	});

export { updateEntryPayloads };
