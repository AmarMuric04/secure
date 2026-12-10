import {
	generateAuthenticationOptions,
	generateRegistrationOptions,
	verifyAuthenticationResponse,
	verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type { Context } from "hono";
import type { z } from "zod";

import { PasskeyModel } from "../db";
import type {
	passkeyAssertionSchema,
	passkeyRegistrationSchema,
} from "../http/schemas";

const RELYING_PARTY_NAME = "Tessera";
const KNOWN_TRANSPORTS = new Set([
	"ble",
	"cable",
	"hybrid",
	"internal",
	"nfc",
	"smart-card",
	"usb",
]);

const readRelyingParty = (context: Context) => {
	const { hostname, origin } = new URL(context.req.url);

	return { rpID: hostname, origin };
};

const toCredentialDescriptor = (passkey: {
	credentialId: string;
	transports?: string[] | null;
}) => ({ id: passkey.credentialId, transports: passkey.transports ?? [] });

const createRegistrationOptions = async ({
	context,
	userId,
	email,
}: {
	context: Context;
	userId: string;
	email: string;
}) => {
	const passkeys = await PasskeyModel.find({ userId })
		.select("credentialId transports")
		.lean();

	return generateRegistrationOptions({
		rpName: RELYING_PARTY_NAME,
		rpID: readRelyingParty(context).rpID,
		userName: email,
		attestationType: "none",
		excludeCredentials: passkeys.map(toCredentialDescriptor),
		authenticatorSelection: {
			residentKey: "preferred",
			userVerification: "preferred",
		},
	});
};

const verifyRegistration = async ({
	context,
	response,
	expectedChallenge,
}: {
	context: Context;
	response: z.infer<typeof passkeyRegistrationSchema>;
	expectedChallenge: string;
}) => {
	const { rpID, origin } = readRelyingParty(context);
	const result = await verifyRegistrationResponse({
		response,
		expectedChallenge,
		expectedOrigin: origin,
		expectedRPID: rpID,
		requireUserVerification: false,
	}).catch(() => null);

	if (!result?.verified) {
		return null;
	}

	const { credential } = result.registrationInfo;

	return {
		...credential,
		transports: (credential.transports ?? []).filter((transport) =>
			KNOWN_TRANSPORTS.has(transport),
		),
	};
};

const createAuthenticationOptions = async ({
	context,
	userId,
}: {
	context: Context;
	userId: string;
}) => {
	const passkeys = await PasskeyModel.find({ userId })
		.select("credentialId transports")
		.lean();

	if (passkeys.length === 0) {
		return null;
	}

	return generateAuthenticationOptions({
		rpID: readRelyingParty(context).rpID,
		allowCredentials: passkeys.map(toCredentialDescriptor),
		userVerification: "preferred",
	});
};

const verifyAuthentication = async ({
	context,
	userId,
	response,
	expectedChallenge,
}: {
	context: Context;
	userId: string;
	response: z.infer<typeof passkeyAssertionSchema>;
	expectedChallenge: string;
}) => {
	const passkey = await PasskeyModel.findOne({
		userId,
		credentialId: response.id,
	}).lean();

	if (!passkey) {
		return false;
	}

	const { rpID, origin } = readRelyingParty(context);
	const result = await verifyAuthenticationResponse({
		response,
		expectedChallenge,
		expectedOrigin: origin,
		expectedRPID: rpID,
		requireUserVerification: false,
		credential: {
			id: passkey.credentialId,
			publicKey: Buffer.from(passkey.publicKey, "base64url"),
			counter: passkey.counter,
			transports: passkey.transports,
		},
	}).catch(() => null);

	if (!result?.verified) {
		return false;
	}

	const { modifiedCount } = await PasskeyModel.updateOne(
		{ _id: passkey._id, counter: passkey.counter },
		{
			counter: result.authenticationInfo.newCounter,
			lastUsedAt: new Date(),
		},
	);

	return modifiedCount === 1;
};

export {
	createAuthenticationOptions,
	createRegistrationOptions,
	verifyAuthentication,
	verifyRegistration,
};
