import mongoose from "mongoose";

import { connectDatabase, UserModel } from "../src/db";
import { isSealedSecret, sealSecret } from "../src/security/secretBox";

await connectDatabase();

const users = await UserModel.find({ mfaSecret: { $exists: true } })
	.select("mfaSecret")
	.lean();
let sealedCount = 0;

for (const user of users) {
	if (!user.mfaSecret || isSealedSecret(user.mfaSecret)) {
		continue;
	}

	const { modifiedCount } = await UserModel.updateOne(
		{ _id: user._id, mfaSecret: user.mfaSecret },
		{
			mfaSecret: sealSecret({
				secret: user.mfaSecret,
				userId: user._id.toString(),
			}),
		},
	);

	sealedCount += modifiedCount;
}

console.info(`Sealed ${sealedCount} of ${users.length} two-factor secrets`);
await mongoose.disconnect();
