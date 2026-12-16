import type { Env } from "../../lib/env";
import {
	MailMessage,
	MailReceipt,
	MailSendError,
	MailTransport,
} from "../mail-message";
import { parseNamedMailbox } from "../mailbox";
import {
	field,
	isSuccess,
	plainToken,
	postJson,
	reasonForStatus,
} from "./post-json";

export type MailpitEnv = Pick<Env, "MAILPIT_URL" | "MAIL_FROM">;

export const IDEMPOTENCY_HEADER = "X-Idempotency-Key";

export class MailpitMailTransport implements MailTransport {
	constructor(private readonly env: MailpitEnv) {}

	async send(message: MailMessage): Promise<MailReceipt> {
		const from = parseNamedMailbox(this.env.MAIL_FROM);
		if (!from) {
			throw new MailSendError(
				"not_configured",
				"MAIL_FROM must look like Name <address>",
			);
		}

		const reply = await postJson(
			"Mailpit",
			`${this.env.MAILPIT_URL.replace(/\/+$/, "")}/api/v1/send`,
			{},
			{
				From: { Email: from.address, Name: from.name },
				To: [{ Email: message.to }],
				Subject: message.subject,
				HTML: message.html,
				Text: message.text,
				Headers: { [IDEMPOTENCY_HEADER]: message.idempotencyKey },
			},
		);

		if (!isSuccess(reply.status)) {
			throw new MailSendError(
				reasonForStatus(reply.status),
				`Mailpit answered ${reply.status}`,
			);
		}

		const messageId = plainToken(field(reply.body, "ID"));
		if (!messageId) {
			throw new MailSendError(
				"unavailable",
				`Mailpit answered ${reply.status} without a valid ID`,
			);
		}
		return { messageId };
	}
}
