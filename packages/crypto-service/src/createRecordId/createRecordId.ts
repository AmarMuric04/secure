import { toHex } from "../encoding";

const createRecordId = () => {
	const bytes = new Uint8Array(12);

	new DataView(bytes.buffer).setUint32(0, Math.floor(Date.now() / 1_000));
	crypto.getRandomValues(bytes.subarray(4));

	return toHex(bytes);
};

export { createRecordId };
