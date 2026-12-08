import { sendEmail } from "./sendEmail";
import { verificationEmailHtml } from "./verificationEmailHtml";

const sendVerificationCode = ({
	email,
	code,
}: {
	email: string;
	code: string;
}) =>
	sendEmail({
		to: email,
		subject: "Your verification code - Sealed",
		html: verificationEmailHtml({ code }),
		text: `Your Sealed verification code is: ${code}\n\nIt expires in 15 minutes. Never share this code with anyone.\n\nIf you didn't request this code, ignore this email.`,
		developmentLog: `Verification code for ${email}: ${code}`,
	});

export { sendVerificationCode };
