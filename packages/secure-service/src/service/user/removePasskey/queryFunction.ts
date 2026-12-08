import { requestApi } from "../../../client";
import { noContentSchema } from "../../../schemas";

const removePasskey = ({ id, authHash }: { id: string; authHash: string }) =>
	requestApi({
		method: "DELETE",
		path: `/api/user/passkeys/${encodeURIComponent(id)}`,
		body: { authHash },
		schema: noContentSchema,
	});

export { removePasskey };
