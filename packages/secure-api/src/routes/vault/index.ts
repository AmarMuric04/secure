import { requireCurrentClient } from "../../http/clientVersion";
import { factory } from "../../http/factory";
import { requireSession } from "../../http/session";
import { categoryRoutes } from "./categories";
import { entryRoutes } from "./entries";
import { keyRoutes } from "./keys";

const vaultRoutes = factory
	.createApp()
	.use(requireSession)
	.use(requireCurrentClient)
	.route("/keys", keyRoutes)
	.route("/categories", categoryRoutes)
	.route("/", entryRoutes);

export { vaultRoutes };
