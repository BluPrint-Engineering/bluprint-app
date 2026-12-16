import { randomUUID } from "node:crypto";
import {
	MailFailureReason,
	MailMessage,
	MailReceipt,
	MailSendError,
	MailTransport,
} from "../mail-message";

export class MemoryMailTransport implements MailTransport {
	readonly sent: MailMessage[] = [];
	private nextFailure: MailFailureReason | undefined;

	failNext(reason: MailFailureReason): void {
		this.nextFailure = reason;
	}

	clear(): void {
		this.sent.length = 0;
		this.nextFailure = undefined;
	}

	send(message: MailMessage): Promise<MailReceipt> {
		const failure = this.nextFailure;
		if (failure) {
			this.nextFailure = undefined;
			return Promise.reject(
				new MailSendError(
					failure,
					`memory transport failed as asked (${failure})`,
				),
			);
		}
		this.sent.push({ ...message });
		return Promise.resolve({ messageId: `memory-${randomUUID()}` });
	}
}
