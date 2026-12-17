import { Transactional } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { InvitationAcceptanceRepository } from "./invitation-acceptance.repository";
import { alreadyInOrganization, invitationNotOpen } from "./invitation-link";

export type AcceptedThrough =
	{ kind: "link"; tokenHash: string } | { kind: "session" };

@Injectable()
export class InvitationAcceptanceWriter {
	constructor(private readonly invitations: InvitationAcceptanceRepository) {}

	@Transactional()
	async accept(
		invitationId: string,
		userId: string,
		through: AcceptedThrough,
	): Promise<void> {
		const accepted = await this.invitations.markAccepted(
			invitationId,
			through.kind === "link" ? through.tokenHash : undefined,
		);
		if (!accepted) throw invitationNotOpen();
		if (!(await this.invitations.insertMember({ ...accepted, userId }))) {
			throw alreadyInOrganization();
		}
		if (accepted.role !== "admin") {
			await this.invitations.insertProjectMembers(
				userId,
				await this.invitations.lockJoiningProjects(invitationId),
			);
		}
		if (through.kind === "link") {
			await this.invitations.markEmailVerified(userId);
		}
	}

	async decline(invitationId: string): Promise<void> {
		if (!(await this.invitations.markDeclined(invitationId))) {
			throw invitationNotOpen();
		}
	}
}
