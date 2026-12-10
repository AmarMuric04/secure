import { signUpAttemptEmailHtml } from "./signUpAttemptEmailHtml";

import { sendEmail } from "./sendEmail";

const sendSignUpAttemptNotice = (email: string) =>
	sendEmail({
		to: email,
		subject: "Someone tried to sign up with your email - Tessera",
		html: signUpAttemptEmailHtml,
		text: "Someone just tried to create a Tessera account with this email address, but you already have one.\n\nIf it was you, sign in instead. If it wasn't, you don't need to do anything: no account was created and nothing changed.",
		developmentLog: `Sign-up attempt notice for ${email}`,
	});

export { sendSignUpAttemptNotice };
