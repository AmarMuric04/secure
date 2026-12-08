import { requestApi } from "../../../client";
import { passwordEntryResponseSchema } from "./schema";

const createPasswordEntry = (entry: {
	id: string;
	encryptionVersion: 2;
	encryptedData: string;
	iv: string;
	keyEpoch: number;
	categoryId: string | null;
}) =>
	requestApi({
		method: "POST",
		path: "/api/vault/passwords",
		body: entry,
		schema: passwordEntryResponseSchema,
	});

export { createPasswordEntry };
