import nodemailer from "nodemailer";

import { getEnv, isProduction } from "../env";

const sendEmail = async ({
	to,
	subject,
	html,
	text,
	developmentLog,
}: {
	to: string;
	subject: string;
	html: string;
	text: string;
	developmentLog: string;
}) => {
	const env = getEnv();

	if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASSWORD) {
		if (isProduction()) {
			throw new Error("SMTP is not configured");
		}

		console.info(`[dev] ${developmentLog}`);

		return;
	}

	const transporter = nodemailer.createTransport({
		host: env.SMTP_HOST,
		port: env.SMTP_PORT,
		secure: env.SMTP_SECURE,
		auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
	});

	await transporter.sendMail({
		from: `"Tessera" <${env.SMTP_FROM ?? env.SMTP_USER}>`,
		to,
		subject,
		html,
		text,
	});
};

export { sendEmail };
