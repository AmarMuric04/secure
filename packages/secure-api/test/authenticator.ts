import {
	createHash,
	generateKeyPairSync,
	randomBytes,
	sign,
} from "node:crypto";

import { callApi, toAuthHash } from "./api";

const ORIGIN = "http://localhost";
const RP_ID = "localhost";
const USER_PRESENT = 0x01;
const USER_VERIFIED = 0x04;
const HAS_CREDENTIAL_DATA = 0x40;

type CborValue = number | string | Buffer | Map<CborValue, CborValue>;

const encodeHead = ({
	majorType,
	length,
}: {
	majorType: number;
	length: number;
}) => {
	if (length < 24) {
		return Buffer.from([(majorType << 5) | length]);
	}

	if (length < 256) {
		return Buffer.from([(majorType << 5) | 24, length]);
	}

	const head = Buffer.alloc(3);

	head.writeUInt8((majorType << 5) | 25, 0);
	head.writeUInt16BE(length, 1);

	return head;
};

const encodeCbor = (value: CborValue): Buffer => {
	if (typeof value === "number") {
		return value >= 0
			? encodeHead({ majorType: 0, length: value })
			: encodeHead({ majorType: 1, length: -1 - value });
	}

	if (typeof value === "string") {
		const bytes = Buffer.from(value);

		return Buffer.concat([
			encodeHead({ majorType: 3, length: bytes.length }),
			bytes,
		]);
	}

	if (Buffer.isBuffer(value)) {
		return Buffer.concat([
			encodeHead({ majorType: 2, length: value.length }),
			value,
		]);
	}

	return Buffer.concat([
		encodeHead({ majorType: 5, length: value.size }),
		...[...value].flatMap(([key, entry]) => [
			encodeCbor(key),
			encodeCbor(entry),
		]),
	]);
};

const toBase64Url = (bytes: Buffer) => bytes.toString("base64url");

const sha256 = (data: Buffer | string) =>
	createHash("sha256").update(data).digest();

const createClientData = ({
	type,
	challenge,
	origin,
}: {
	type: "webauthn.create" | "webauthn.get";
	challenge: string;
	origin: string;
}) =>
	Buffer.from(
		JSON.stringify({ type, challenge, origin, crossOrigin: false }),
	);

const createAuthenticatorData = ({
	flags,
	counter,
	credentialData = Buffer.alloc(0),
}: {
	flags: number;
	counter: number;
	credentialData?: Buffer;
}) => {
	const counterBytes = Buffer.alloc(4);

	counterBytes.writeUInt32BE(counter);

	return Buffer.concat([
		sha256(RP_ID),
		Buffer.from([flags]),
		counterBytes,
		credentialData,
	]);
};

const createAuthenticator = () => {
	const { privateKey, publicKey } = generateKeyPairSync("ec", {
		namedCurve: "P-256",
	});
	const credentialId = randomBytes(16);
	const { x = "", y = "" } = publicKey.export({ format: "jwk" });
	const coseKey = encodeCbor(
		new Map<CborValue, CborValue>([
			[1, 2],
			[3, -7],
			[-1, 1],
			[-2, Buffer.from(x, "base64url")],
			[-3, Buffer.from(y, "base64url")],
		]),
	);
	let signCount = 0;

	const register = ({
		challenge,
		origin = ORIGIN,
	}: {
		challenge: string;
		origin?: string;
	}) => {
		const credentialLength = Buffer.alloc(2);

		credentialLength.writeUInt16BE(credentialId.length);

		const authenticatorData = createAuthenticatorData({
			flags: USER_PRESENT | USER_VERIFIED | HAS_CREDENTIAL_DATA,
			counter: signCount,
			credentialData: Buffer.concat([
				Buffer.alloc(16),
				credentialLength,
				credentialId,
				coseKey,
			]),
		});
		const attestationObject = encodeCbor(
			new Map<CborValue, CborValue>([
				["fmt", "none"],
				["attStmt", new Map()],
				["authData", authenticatorData],
			]),
		);

		return {
			id: toBase64Url(credentialId),
			rawId: toBase64Url(credentialId),
			type: "public-key",
			clientExtensionResults: {},
			response: {
				clientDataJSON: toBase64Url(
					createClientData({
						type: "webauthn.create",
						challenge,
						origin,
					}),
				),
				attestationObject: toBase64Url(attestationObject),
				transports: ["internal"],
			},
		};
	};

	const authenticate = ({
		challenge,
		origin = ORIGIN,
		counter = signCount + 1,
	}: {
		challenge: string;
		origin?: string;
		counter?: number;
	}) => {
		signCount = Math.max(signCount, counter);

		const authenticatorData = createAuthenticatorData({
			flags: USER_PRESENT | USER_VERIFIED,
			counter,
		});
		const clientData = createClientData({
			type: "webauthn.get",
			challenge,
			origin,
		});
		const signature = sign(
			"sha256",
			Buffer.concat([authenticatorData, sha256(clientData)]),
			privateKey,
		);

		return {
			id: toBase64Url(credentialId),
			rawId: toBase64Url(credentialId),
			type: "public-key",
			clientExtensionResults: {},
			response: {
				clientDataJSON: toBase64Url(clientData),
				authenticatorData: toBase64Url(authenticatorData),
				signature: toBase64Url(signature),
			},
		};
	};

	return { register, authenticate };
};

const addPasskey = async ({
	cookie,
	password,
	authenticator = createAuthenticator(),
}: {
	cookie: string;
	password: string;
	authenticator?: ReturnType<typeof createAuthenticator>;
}) => {
	const optionsResponse = await callApi({
		path: "/user/passkeys/options",
		cookie,
		body: { authHash: toAuthHash(password) },
	});
	const { options } = (await optionsResponse.json()) as {
		options: { challenge: string };
	};
	const response = await callApi({
		path: "/user/passkeys",
		cookie,
		body: {
			name: "Test device",
			response: authenticator.register({ challenge: options.challenge }),
		},
	});

	return { authenticator, response };
};

const readPasskeyChallenge = async ({ mfaToken }: { mfaToken: string }) => {
	const response = await callApi({
		path: "/auth/mfa/options",
		body: { mfaToken },
	});
	const { methods, passkeyOptions } = (await response.json()) as {
		methods: string[];
		passkeyOptions: { challenge: string } | null;
	};

	return { methods, challenge: passkeyOptions?.challenge ?? "" };
};

export { addPasskey, createAuthenticator, readPasskeyChallenge };
