import type {
	CreateInvitations,
	CreateInvitationsResult,
} from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { InvitationAccess } from "./invitation-access";
import { InvitationBatchWriter } from "./invitation-batch-writer";
import { InvitationSender } from "./email/invitation-sender";

@Injectable()
export class InvitationsService {
	constructor(
		private readonly access: InvitationAccess,
		private readonly writer: InvitationBatchWriter,
		private readonly sender: InvitationSender,
	) {}

	async create(
		userId: string,
		request: CreateInvitations,
	): Promise<CreateInvitationsResult> {
		const caller = await this.access.inviter(userId);
		const written = await this.writer.write(caller, request);
		const sent = await this.sender.sendInOrder(
			written.flatMap(({ mail }) => mail ?? []),
		);

		return {
			results: written.map(({ email, outcome, mail }) => ({
				email,
				outcome,
				invitationId: mail?.invitationId ?? null,
				sent: mail !== null && sent.has(mail.invitationId),
			})),
		};
	}
}
