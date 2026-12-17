import type { EffectiveRole, ProjectStatus } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { user } from "../auth/auth.entity";
import { DatabaseAdapter } from "../db/database.module";
import { member } from "../members/member.entity";
import { organization } from "../organizations/organization.entity";
import { projectMember } from "../project-members/project-member.entity";
import { project } from "../projects/project.entity";

export interface RequestedProject {
	id: string;
	status: ProjectStatus;
	callerRole: EffectiveRole | null;
}

export interface InvitationNames {
	inviterName: string;
	organizationName: string;
}

const lowerEmail = sql<string>`lower(${user.email})`;

@Injectable()
export class InvitationContextRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async managedActiveProjectIds(userId: string): Promise<string[]> {
		const rows = await this.txHost.tx
			.select({ projectId: projectMember.projectId })
			.from(projectMember)
			.innerJoin(project, eq(project.id, projectMember.projectId))
			.innerJoin(
				member,
				and(
					eq(member.organizationId, project.organizationId),
					eq(member.userId, userId),
				),
			)
			.where(
				and(
					eq(projectMember.userId, userId),
					eq(projectMember.role, "manager"),
					eq(project.status, "active"),
				),
			);

		return rows.map(({ projectId }) => projectId);
	}

	async lockProjects(
		organizationId: string,
		callerId: string,
		projectIds: string[],
	): Promise<RequestedProject[]> {
		if (projectIds.length === 0) return [];
		return this.txHost.tx
			.select({
				id: project.id,
				status: project.status,
				callerRole: projectMember.role,
			})
			.from(project)
			.leftJoin(
				projectMember,
				and(
					eq(projectMember.projectId, project.id),
					eq(projectMember.userId, callerId),
				),
			)
			.where(
				and(
					eq(project.organizationId, organizationId),
					inArray(project.id, projectIds),
				),
			)
			.orderBy(asc(project.id))
			.for("share", { of: project });
	}

	async memberEmails(
		organizationId: string,
		emails: string[],
	): Promise<Set<string>> {
		const rows = await this.txHost.tx
			.select({ email: lowerEmail })
			.from(user)
			.innerJoin(member, eq(member.userId, user.id))
			.where(
				and(
					eq(member.organizationId, organizationId),
					inArray(lowerEmail, emails),
				),
			);

		return new Set(rows.map(({ email }) => email));
	}

	async namesFor(
		inviterId: string,
		organizationId: string,
	): Promise<InvitationNames> {
		const [found] = await this.txHost.tx
			.select({ inviterName: user.name, organizationName: organization.name })
			.from(user)
			.innerJoin(organization, eq(organization.id, organizationId))
			.where(eq(user.id, inviterId));

		return found!;
	}
}
