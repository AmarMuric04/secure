import { toHex } from "../encoding";

const hashSha256 = async (text: string) =>
	toHex(
		await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)),
	);

export { hashSha256 };
