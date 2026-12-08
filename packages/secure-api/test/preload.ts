import { afterAll } from "bun:test";
import { MongoMemoryServer } from "mongodb-memory-server";

const database = await MongoMemoryServer.create();

process.env.NODE_ENV = "test";
process.env.MONGODB_URI = database.getUri("secure-test");
process.env.SERVER_SECRET = "test-server-secret-that-is-long-enough";

afterAll(async () => {
	const { default: mongoose } = await import("mongoose");

	await mongoose.disconnect();
	await database.stop();
});
