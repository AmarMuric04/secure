import { requireCurrentClient } from "../../http/clientVersion";
import { factory } from "../../http/factory";
import { requireSession } from "../../http/session";
import { categoryRoutes } from "./categories";
import { entryRoutes } from "./entries";
import { formatRoutes } from "./format";
import { keyRoutes } from "./keys";
import { layoutRoutes } from "./layout";

const vaultRoutes = factory
	.createApp()
	.use(requireSession)
	.use(requireCurrentClient)
	.route("/keys", keyRoutes)
	.route("/categories", categoryRoutes)
	.route("/format", formatRoutes)
	.route("/layout", layoutRoutes)
	.route("/", entryRoutes);

export { vaultRoutes };
