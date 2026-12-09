import { z } from "zod";

import { CategoryModel, UserModel } from "../../db";
import { notFound } from "../../http/errors";
import { factory } from "../../http/factory";
import { readBody } from "../../http/request";
import { recordIdSchema } from "../../http/schemas";

const ROOT_CONTAINER = "root";
const MAX_TILES = 5_000;

const layoutRoutes = factory.createApp().put("/", async (context) => {
	const { containerId, ids } = await readBody({
		context,
		schema: z.object({
			containerId: z.union([z.literal(ROOT_CONTAINER), recordIdSchema]),
			ids: z.array(recordIdSchema).max(MAX_TILES),
		}),
	});
	const { userId } = context.var.auth;

	if (
		containerId !== ROOT_CONTAINER &&
		!(await CategoryModel.exists({ _id: containerId, userId }))
	) {
		throw notFound("Folder not found");
	}

	await UserModel.updateOne(
		{ _id: userId },
		{ $set: { [`homeLayout.${containerId}`]: [...new Set(ids)] } },
	);

	return context.body(null, 204);
});

export { layoutRoutes };
