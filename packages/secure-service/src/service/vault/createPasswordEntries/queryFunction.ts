import { requestApi } from "../../../client";
import { createdEntriesSchema } from "./schema";

const createPasswordEntries = (
	entries: {
		id: string;
		encryptionVersion: 2;
		encryptedData: string;
		iv: string;
		keyEpoch: number;
		categoryId: string | null;
	}[],
) =>
	requestApi({
		method: "POST",
		path: "/api/vault/passwords/bulk",
		body: { entries },
		schema: createdEntriesSchema,
	});

export { createPasswordEntries };
