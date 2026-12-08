import { requestApi } from "../../../client";
import { passkeysSchema } from "./schema";

const getPasskeys = () =>
	requestApi({ path: "/api/user/passkeys", schema: passkeysSchema });

export { getPasskeys };
