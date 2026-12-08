const CHANNEL_NAME = "secure:vault";

let channel: BroadcastChannel | null = null;

const getChannel = () => {
	channel ??= new BroadcastChannel(CHANNEL_NAME);

	return channel;
};

const isVaultEvent = (data: unknown) =>
	data === "lock" || data === "signed-out";

const announceVaultEvent = (event: "lock" | "signed-out") => {
	getChannel().postMessage(event);
};

const listenForVaultEvents = (
	onEvent: (event: "lock" | "signed-out") => void,
) => {
	const handleMessage = ({ data }: MessageEvent<unknown>) => {
		if (isVaultEvent(data)) {
			onEvent(data);
		}
	};

	getChannel().addEventListener("message", handleMessage);

	return () => getChannel().removeEventListener("message", handleMessage);
};

export { announceVaultEvent, listenForVaultEvents };
