import { Injectable, Logger } from "@nestjs/common";
import {
	MailMessage,
	mailMessageSchema,
	MailReceipt,
	MailSendError,
	MailTransport,
} from "./mail-message";

function describeFailure(error: unknown): string {
	if (error instanceof MailSendError) return error.message;
	return error instanceof Error ? error.name : "non-error thrown";
}

@Injectable()
export class MailService {
	private readonly logger = new Logger(MailService.name);

	constructor(private readonly transport: MailTransport) {}

	async send(message: MailMessage): Promise<MailReceipt> {
		const trace = `template=${message.template} idempotencyKey=${message.idempotencyKey}`;
		const parsed = mailMessageSchema.safeParse(message);
		if (!parsed.success) {
			const fields = parsed.error.issues.map((issue) => issue.path.join("."));
			this.logger.warn(
				`Mail refused before sending: ${trace} invalid=${fields.join(",")}`,
			);
			throw new MailSendError(
				"rejected",
				`Invalid mail message: ${fields.join(", ")}`,
			);
		}

		try {
			const receipt = await this.transport.send(parsed.data);
			this.logger.log(`Mail sent: ${trace} messageId=${receipt.messageId}`);
			return receipt;
		} catch (error) {
			const reason = error instanceof MailSendError ? error.reason : "unknown";
			this.logger.warn(
				`Mail not sent: ${trace} reason=${reason} (${describeFailure(error)})`,
			);
			throw error;
		}
	}
}
