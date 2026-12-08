import { requestApi } from "../../../client";
import { migratedVaultSchema } from "./schema";

const migrateVault = (migration: {
	entries: {
		id: string;
		expectedRevision: number;
		encryptedData: string;
		iv: string;
	}[];
	categories: {
		id: string;
		expectedRevision: number;
		encryptedData: string;
		iv: string;
	}[];
}) =>
	requestApi({
		method: "POST",
		path: "/api/vault/format/migrate",
		body: migration,
		schema: migratedVaultSchema,
	});

export { migrateVault };
