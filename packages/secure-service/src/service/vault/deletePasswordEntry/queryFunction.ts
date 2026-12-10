import { requestApi } from "../../../client";
import { noContentSchema } from "../../../schemas";

const toDeleteQuery = ({
	isPermanent,
	expectedRevision,
}: {
	isPermanent: boolean;
	expectedRevision?: number;
}) => {
	const query = new URLSearchParams();

	if (isPermanent) {
		query.set("permanent", "true");
	}

	if (expectedRevision !== undefined) {
		query.set("expectedRevision", String(expectedRevision));
	}

	const text = query.toString();

	return text ? `?${text}` : "";
};

const deletePasswordEntry = ({
	id,
	isPermanent,
	expectedRevision,
}: {
	id: string;
	isPermanent: boolean;
	expectedRevision?: number;
}) =>
	requestApi({
		method: "DELETE",
		path: `/api/vault/passwords/${encodeURIComponent(id)}${toDeleteQuery({ isPermanent, expectedRevision })}`,
		schema: noContentSchema,
	});

export { deletePasswordEntry };
