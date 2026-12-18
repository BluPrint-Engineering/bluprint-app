import type { DefaultRole, EffectiveRole } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import {
	and,
	asc,
	desc,
	eq,
	inArray,
	isNull,
	type SQL,
	sql,
} from "drizzle-orm";
import { user } from "../../auth/auth.entity";
import { DatabaseAdapter } from "../../db/database.module";
import { member } from "../../members/member.entity";
import { organization } from "../../organizations/organization.entity";
import { projectMember } from "../../project-members/project-member.entity";
import { project } from "../../projects/project.entity";
import { invitationProject } from "../invitation-project.entity";
import { invitation } from "../invitation.entity";
import type { InvitationRow } from "../invitations.repository";

export interface InviteeInvitation {
	id: string;
	email: string;
	role: DefaultRole;
	status: InvitationRow["status"];
	withinExpiry: boolean;
	expiresAt: Date;
	createdAt: Date;
	inviterName: string;
	inviterImage: string | null;
	organizationName: string;
}

export interface JoiningProject {
	invitationId: string;
	projectId: string;
	name: string;
	role: EffectiveRole;
}

export interface AcceptedInvitation {
	organizationId: string;
	role: DefaultRole;
}

const withinExpiry = sql<boolean>`${invitation.expiresAt} > now()`;
const open = and(eq(invitation.status, "pending"), withinExpiry);
const byProjectName = sql`${project.name} collate "pt-BR-x-icu"`;
const joinsProject = and(
	isNull(invitationProject.cancelledAt),
	eq(project.status, "active"),
);

@Injectable()
export class InvitationAcceptanceRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	private async invitationsWhere(
		where: SQL | undefined,
	): Promise<InviteeInvitation[]> {
		return this.txHost.tx
			.select({
				id: invitation.id,
				email: invitation.email,
				role: invitation.role,
				status: invitation.status,
				withinExpiry,
				expiresAt: invitation.expiresAt,
				createdAt: invitation.createdAt,
				inviterName: user.name,
				inviterImage: user.image,
				organizationName: organization.name,
			})
			.from(invitation)
			.innerJoin(user, eq(user.id, invitation.invitedBy))
			.innerJoin(organization, eq(organization.id, invitation.organizationId))
			.where(where)
			.orderBy(desc(invitation.createdAt), desc(invitation.id));
	}

	async findByTokenHash(
		tokenHash: string,
	): Promise<InviteeInvitation | undefined> {
		const [found] = await this.invitationsWhere(
			eq(invitation.tokenHash, tokenHash),
		);
		return found;
	}

	async findForEmail(
		id: string,
		email: string,
	): Promise<InviteeInvitation | undefined> {
		const [found] = await this.invitationsWhere(
			and(eq(invitation.id, id), eq(invitation.email, email)),
		);
		return found;
	}

	listOpenFor(email: string): Promise<InviteeInvitation[]> {
		return this.invitationsWhere(and(eq(invitation.email, email), open));
	}

	async joiningProjects(invitationIds: string[]): Promise<JoiningProject[]> {
		if (invitationIds.length === 0) return [];
		return this.txHost.tx
			.select({
				invitationId: invitationProject.invitationId,
				projectId: invitationProject.projectId,
				name: project.name,
				role: invitationProject.role,
			})
			.from(invitationProject)
			.innerJoin(project, eq(project.id, invitationProject.projectId))
			.where(
				and(
					inArray(invitationProject.invitationId, invitationIds),
					joinsProject,
				),
			)
			.orderBy(asc(byProjectName), asc(project.id));
	}

	async accountExists(email: string): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: user.id })
			.from(user)
			.where(eq(sql`lower(${user.email})`, email))
			.limit(1);
		return found !== undefined;
	}

	async markAccepted(
		id: string,
		tokenHash?: string,
	): Promise<AcceptedInvitation | undefined> {
		const [accepted] = await this.txHost.tx
			.update(invitation)
			.set({ status: "accepted" })
			.where(
				and(
					eq(invitation.id, id),
					open,
					tokenHash === undefined
						? undefined
						: eq(invitation.tokenHash, tokenHash),
				),
			)
			.returning({
				organizationId: invitation.organizationId,
				role: invitation.role,
			});
		return accepted;
	}

	async markDeclined(id: string): Promise<boolean> {
		const declined = await this.txHost.tx
			.update(invitation)
			.set({ status: "declined" })
			.where(and(eq(invitation.id, id), open))
			.returning({ id: invitation.id });
		return declined.length > 0;
	}

	async insertMember(
		values: AcceptedInvitation & { userId: string },
	): Promise<boolean> {
		const inserted = await this.txHost.tx
			.insert(member)
			.values(values)
			.onConflictDoNothing({ target: member.userId })
			.returning({ id: member.id });
		return inserted.length > 0;
	}

	lockJoiningProjects(invitationId: string): Promise<JoiningProject[]> {
		return this.txHost.tx
			.select({
				invitationId: invitationProject.invitationId,
				projectId: invitationProject.projectId,
				name: project.name,
				role: invitationProject.role,
			})
			.from(invitationProject)
			.innerJoin(project, eq(project.id, invitationProject.projectId))
			.where(
				and(eq(invitationProject.invitationId, invitationId), joinsProject),
			)
			.orderBy(asc(project.id))
			.for("share", { of: project });
	}

	async insertProjectMembers(
		userId: string,
		projects: JoiningProject[],
	): Promise<void> {
		if (projects.length === 0) return;
		await this.txHost.tx
			.insert(projectMember)
			.values(
				projects.map(({ projectId, role }) => ({ projectId, userId, role })),
			);
	}

	async markEmailVerified(userId: string): Promise<void> {
		await this.txHost.tx
			.update(user)
			.set({ emailVerified: true })
			.where(eq(user.id, userId));
	}

	async deleteAccount(userId: string): Promise<void> {
		await this.txHost.tx.delete(user).where(eq(user.id, userId));
	}
}
