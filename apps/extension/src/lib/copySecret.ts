import { sendToKeeper } from "./keeperChannel";

const copySecret = async ({
	value,
	clearAfterSeconds,
}: {
	value: string;
	clearAfterSeconds: number;
}) => {
	await navigator.clipboard.writeText(value);
	sendToKeeper({ type: "copied", clearAfterSeconds });
};

export { copySecret };
