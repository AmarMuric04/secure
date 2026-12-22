import { z } from "zod";

import { ENSURE_KEEPER_MESSAGE } from "./keeperMessages";

const CHANNEL_NAME = "tessera:keeper";
const KEEPER_REPLY_TIMEOUT_MS = 2_000;

const keyringSchema = z.object({
	vaultKey: z.instanceof(CryptoKey),
	keyEpoch: z.number(),
	previousKeys: z.array(
		z.object({ epoch: z.number(), key: z.instanceof(CryptoKey) }),
	),
});

const popupMessageSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("request") }),
	z.object({
		type: z.literal("hold"),
		keyring: keyringSchema,
		autoLockMinutes: z.number().positive(),
	}),
	z.object({ type: z.literal("forget") }),
	z.object({
		type: z.literal("copied"),
		clearAfterSeconds: z.number().positive(),
	}),
]);

const keeperMessageSchema = z.discriminatedUnion("type", [
	z.object({ type: z.literal("keyring"), keyring: keyringSchema.nullable() }),
	z.object({ type: z.literal("locked") }),
]);

let channel: BroadcastChannel | null = null;

const getChannel = () => {
	channel ??= new BroadcastChannel(CHANNEL_NAME);

	return channel;
};

const listen = <Schema extends z.ZodType>({
	schema,
	onMessage,
}: {
	schema: Schema;
	onMessage: (message: z.infer<Schema>) => void;
}) => {
	const handleMessage = ({ data }: MessageEvent<unknown>) => {
		const parsed = schema.safeParse(data);

		if (parsed.success) {
			onMessage(parsed.data);
		}
	};

	getChannel().addEventListener("message", handleMessage);

	return () => getChannel().removeEventListener("message", handleMessage);
};

const sendToKeeper = (message: z.infer<typeof popupMessageSchema>) => {
	getChannel().postMessage(message);
};

const sendToPopup = (message: z.infer<typeof keeperMessageSchema>) => {
	getChannel().postMessage(message);
};

const listenToKeeper = (
	onMessage: (message: z.infer<typeof keeperMessageSchema>) => void,
) => listen({ schema: keeperMessageSchema, onMessage });

const listenToPopup = (
	onMessage: (message: z.infer<typeof popupMessageSchema>) => void,
) => listen({ schema: popupMessageSchema, onMessage });

const ensureKeeper = async () => {
	const reply: unknown = await chrome.runtime.sendMessage(
		ENSURE_KEEPER_MESSAGE,
	);

	if (reply !== true) {
		throw new Error("The extension couldn't start its background keeper");
	}
};

const requestKeyring = async () => {
	await ensureKeeper();

	return new Promise<z.infer<typeof keyringSchema> | null>(
		(resolve, reject) => {
			const timeoutId = window.setTimeout(() => {
				stopListening();
				reject(
					new Error(
						"The extension's background keeper didn't answer",
					),
				);
			}, KEEPER_REPLY_TIMEOUT_MS);
			const stopListening = listenToKeeper((message) => {
				if (message.type !== "keyring") {
					return;
				}

				window.clearTimeout(timeoutId);
				stopListening();
				resolve(message.keyring);
			});

			sendToKeeper({ type: "request" });
		},
	);
};

export {
	keyringSchema,
	listenToKeeper,
	listenToPopup,
	requestKeyring,
	sendToKeeper,
	sendToPopup,
};
