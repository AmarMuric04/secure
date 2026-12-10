const CHANNEL_NAME = "secure:outbox";
const CHANGED_EVENT = "changed";

let channel: BroadcastChannel | null = null;

const getChannel = () => {
	channel ??= new BroadcastChannel(CHANNEL_NAME);

	return channel;
};

const announceOutboxChange = () => {
	getChannel().postMessage(CHANGED_EVENT);
};

const listenForOutboxChanges = (onChange: () => void) => {
	const handleMessage = ({ data }: MessageEvent<unknown>) => {
		if (data === CHANGED_EVENT) {
			onChange();
		}
	};

	getChannel().addEventListener("message", handleMessage);

	return () => getChannel().removeEventListener("message", handleMessage);
};

export { announceOutboxChange, listenForOutboxChanges };
