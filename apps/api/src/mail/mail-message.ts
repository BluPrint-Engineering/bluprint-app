import { z } from "zod";

export const IDEMPOTENCY_KEY_MAX_LENGTH = 256;

export const mailMessageSchema = z.object({
	to: z.email(),
	subject: z.string().min(1),
	html: z.string().min(1),
	text: z.string().min(1),
	idempotencyKey: z.string().min(1).max(IDEMPOTENCY_KEY_MAX_LENGTH),
	template: z.string().min(1),
});

export type MailMessage = z.infer<typeof mailMessageSchema>;

export interface MailReceipt {
	messageId: string;
}

export type MailFailureReason = "not_configured" | "rejected" | "unavailable";

export class MailSendError extends Error {
	constructor(
		readonly reason: MailFailureReason,
		message: string,
		options?: ErrorOptions,
	) {
		super(message, options);
		this.name = "MailSendError";
	}
}

export abstract class MailTransport {
	abstract send(message: MailMessage): Promise<MailReceipt>;
}
