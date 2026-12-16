import type { Env } from "../../lib/env";
import {
	MailMessage,
	MailReceipt,
	MailSendError,
	MailTransport,
} from "../mail-message";
import {
	isSuccess,
	postJson,
	reasonForStatus,
	SEND_TIMEOUT_MS,
} from "./post-json";

export type MailpitEnv = Pick<Env, "MAILPIT_URL" | "MAIL_FROM">;

export const IDEMPOTENCY_HEADER = "X-Idempotency-Key";

interface MailpitAddress {
	Email: string;
	Name: string;
}

function parseMailbox(mailbox: string): MailpitAddress {
	const [, name = "", email = mailbox] =
		/^(.*?)\s*<([^<>]+)>$/.exec(mailbox) ?? [];
	return { Email: email.trim(), Name: name.trim() };
}

export class MailpitMailTransport implements MailTransport {
	constructor(
		private readonly env: MailpitEnv,
		private readonly timeoutMs = SEND_TIMEOUT_MS,
	) {}

	async send(message: MailMessage): Promise<MailReceipt> {
		const reply = await postJson(
			"Mailpit",
			`${this.env.MAILPIT_URL.replace(/\/+$/, "")}/api/v1/send`,
			{},
			{
				From: parseMailbox(this.env.MAIL_FROM),
				To: [{ Email: message.to }],
				Subject: message.subject,
				HTML: message.html,
				Text: message.text,
				Headers: { [IDEMPOTENCY_HEADER]: message.idempotencyKey },
			},
			this.timeoutMs,
		);

		if (!isSuccess(reply.status)) {
			throw new MailSendError(
				reasonForStatus(reply.status),
				`Mailpit answered ${reply.status}`,
			);
		}

		const id = (reply.body as { ID?: unknown } | undefined)?.ID;
		if (typeof id !== "string" || id.length === 0) {
			throw new MailSendError(
				"unavailable",
				`Mailpit answered ${reply.status} without an ID`,
			);
		}
		return { messageId: id };
	}
}
