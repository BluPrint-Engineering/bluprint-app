import type { Env } from "../../lib/env";
import {
	MailMessage,
	MailReceipt,
	MailSendError,
	MailTransport,
} from "../mail-message";
import {
	field,
	isSuccess,
	plainToken,
	postJson,
	reasonForStatus,
} from "./post-json";

export type ResendEnv = Pick<
	Env,
	"RESEND_API_KEY" | "RESEND_API_URL" | "MAIL_FROM"
>;

export const RESEND_USER_AGENT = "bluprint-api";

const CONCURRENT_IDEMPOTENT_REQUESTS = "concurrent_idempotent_requests";

export class ResendMailTransport implements MailTransport {
	constructor(private readonly env: ResendEnv) {}

	async send(message: MailMessage): Promise<MailReceipt> {
		const apiKey = this.env.RESEND_API_KEY;
		if (!apiKey) {
			throw new MailSendError(
				"not_configured",
				"Resend is not configured: set RESEND_API_KEY (see .env.example).",
			);
		}

		const reply = await postJson(
			"Resend",
			`${this.env.RESEND_API_URL.replace(/\/+$/, "")}/emails`,
			{
				Authorization: `Bearer ${apiKey}`,
				// Resend answers 403 to a request without a User-Agent.
				"User-Agent": RESEND_USER_AGENT,
				"Idempotency-Key": message.idempotencyKey,
			},
			{
				from: this.env.MAIL_FROM,
				to: message.to,
				subject: message.subject,
				html: message.html,
				text: message.text,
			},
		);

		if (!isSuccess(reply.status)) {
			const errorName = plainToken(field(reply.body, "name"));
			const concurrent =
				reply.status === 409 && errorName === CONCURRENT_IDEMPOTENT_REQUESTS;
			throw new MailSendError(
				concurrent ? "unavailable" : reasonForStatus(reply.status),
				`Resend answered ${reply.status}${errorName ? ` ${errorName}` : ""}`,
			);
		}

		const messageId = plainToken(field(reply.body, "id"));
		if (!messageId) {
			throw new MailSendError(
				"unavailable",
				`Resend answered ${reply.status} without a valid id`,
			);
		}
		return { messageId };
	}
}
