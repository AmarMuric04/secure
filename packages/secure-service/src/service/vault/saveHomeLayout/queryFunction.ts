import { requestApi } from "../../../client";
import { noContentSchema } from "../../../schemas";

const saveHomeLayout = (layout: { containerId: string; ids: string[] }) =>
	requestApi({
		method: "PUT",
		path: "/api/vault/layout",
		body: layout,
		schema: noContentSchema,
	});

export { saveHomeLayout };
