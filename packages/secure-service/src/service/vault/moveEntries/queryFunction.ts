import { requestApi } from "../../../client";
import { movedEntriesSchema } from "./schema";

const moveEntries = (
	changes: {
		id: string;
		expectedRevision: number;
		encryptedData: string;
		iv: string;
		keyEpoch: number;
		categoryId: string | null;
	}[],
) =>
	requestApi({
		method: "PATCH",
		path: "/api/vault/passwords/category",
		body: { changes },
		schema: movedEntriesSchema,
	});

export { moveEntries };
