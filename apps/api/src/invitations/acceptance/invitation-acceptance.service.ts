import {
	INVITATION_NOT_FOUND,
	type InvitationLookup,
	type InvitationViewer,
	type InvitedProject,
	type MyInvitationList,
} from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { ProblemException } from "../../common/problems/problem.exception";
import { ProfilePhotoService } from "../../profile/photo/profile-photo.service";
import { MembersRepository } from "../../members/members.repository";
import { hashInvitationToken } from "../invitation-token";
import {
	InvitationAcceptanceRepository,
	type InviteeInvitation,
	type JoiningProject,
} from "./invitation-acceptance.repository";
import { InvitationAcceptanceWriter } from "./invitation-acceptance-writer";
import { linkState, requireOpen } from "./invitation-link";

export interface SessionPerson {
	id: string;
	email: string;
}

function projectsByInvitation(
	rows: JoiningProject[],
): Map<string, InvitedProject[]> {
	const grouped = new Map<string, InvitedProject[]>();
	for (const { invitationId, name, role } of rows) {
		grouped.set(invitationId, [
			...(grouped.get(invitationId) ?? []),
			{ name, role },
		]);
	}
	return grouped;
}

@Injectable()
export class InvitationAcceptanceService {
	constructor(
		private readonly invitations: InvitationAcceptanceRepository,
		private readonly members: MembersRepository,
		private readonly writer: InvitationAcceptanceWriter,
		private readonly photos: ProfilePhotoService,
	) {}

	async lookup(
		token: string,
		person: SessionPerson | null,
	): Promise<InvitationLookup> {
		const row = await this.invitations.findByTokenHash(
			hashInvitationToken(token),
		);
		if (!row) {
			return {
				state: "expired",
				invitedBy: null,
				invitedByImage: null,
				invitation: null,
				viewer: null,
			};
		}
		const state = linkState(row);
		const invitedByImage = await this.photos.readUrlOf(row.inviterImage);
		if (state !== "open") {
			return {
				state,
				invitedBy: row.inviterName,
				invitedByImage,
				invitation: null,
				viewer: null,
			};
		}

		const projects = projectsByInvitation(
			await this.invitations.joiningProjects([row.id]),
		);
		return {
			state,
			invitedBy: row.inviterName,
			invitedByImage,
			invitation: {
				id: row.id,
				email: row.email,
				organizationName: row.organizationName,
				role: row.role,
				projects: projects.get(row.id) ?? [],
				expiresAt: row.expiresAt.toISOString(),
				hasAccount: await this.invitations.accountExists(row.email),
			},
			viewer: await this.viewerOf(person, row.email),
		};
	}

	async listMine(person: SessionPerson): Promise<MyInvitationList> {
		if (await this.members.findByUser(person.id)) return { invitations: [] };

		const rows = await this.invitations.listOpenFor(emailOf(person));
		const projects = projectsByInvitation(
			await this.invitations.joiningProjects(rows.map(({ id }) => id)),
		);
		return {
			invitations: rows.map((row) => ({
				id: row.id,
				organizationName: row.organizationName,
				invitedBy: row.inviterName,
				invitedByImage: row.inviterImage,
				role: row.role,
				projects: projects.get(row.id) ?? [],
				expiresAt: row.expiresAt.toISOString(),
			})),
		};
	}

	async accept(person: SessionPerson, id: string): Promise<void> {
		requireOpen(await this.mine(person, id));
		await this.writer.accept(id, person.id, { kind: "session" });
	}

	async decline(person: SessionPerson, id: string): Promise<void> {
		requireOpen(await this.mine(person, id));
		await this.writer.decline(id);
	}

	private async mine(
		person: SessionPerson,
		id: string,
	): Promise<InviteeInvitation> {
		const row = await this.invitations.findForEmail(id, emailOf(person));
		if (!row) {
			throw new ProblemException({
				status: 404,
				code: INVITATION_NOT_FOUND,
				detail: "The invitation does not exist or was sent to another e-mail.",
			});
		}
		return row;
	}

	private async viewerOf(
		person: SessionPerson | null,
		invitedEmail: string,
	): Promise<InvitationViewer> {
		if (!person) return "anonymous";
		if (emailOf(person) !== invitedEmail) return "other_email";
		return (await this.members.findByUser(person.id))
			? "other_organization"
			: "invitee";
	}
}

function emailOf(person: SessionPerson): string {
	return person.email.toLowerCase();
}
