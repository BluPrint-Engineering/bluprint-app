import type {
	DefaultRole,
	EffectiveRole,
	ProjectStatus,
} from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { session, user } from "../auth/auth.entity";
import { DatabaseAdapter } from "../db/database.module";
import { member } from "../members/member.entity";
import { projectMember } from "../project-members/project-member.entity";
import { project } from "../projects/project.entity";

export type PersonRow = {
	userId: string;
	name: string;
	image: string | null;
	email: string;
	role: DefaultRole;
};

export type PersonProjectRow = {
	userId: string;
	projectId: string;
	name: string;
	status: ProjectStatus;
	role: EffectiveRole;
};

@Injectable()
export class PeopleRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	private people(organizationId: string, userId?: string) {
		return this.txHost.tx
			.select({
				userId: user.id,
				name: user.name,
				image: user.image,
				email: user.email,
				role: member.role,
			})
			.from(member)
			.innerJoin(user, eq(user.id, member.userId))
			.where(
				and(
					eq(member.organizationId, organizationId),
					userId === undefined ? undefined : eq(member.userId, userId),
				),
			)
			.orderBy(asc(sql`${user.name} collate "pt-BR-x-icu"`), asc(user.id));
	}

	list(organizationId: string): Promise<PersonRow[]> {
		return this.people(organizationId);
	}

	async find(
		organizationId: string,
		userId: string,
	): Promise<PersonRow | undefined> {
		const [found] = await this.people(organizationId, userId);
		return found;
	}

	projectsOf(
		organizationId: string,
		userId?: string,
	): Promise<PersonProjectRow[]> {
		return this.txHost.tx
			.select({
				userId: projectMember.userId,
				projectId: project.id,
				name: project.name,
				status: project.status,
				role: projectMember.role,
			})
			.from(projectMember)
			.innerJoin(project, eq(project.id, projectMember.projectId))
			.where(
				and(
					eq(project.organizationId, organizationId),
					userId === undefined ? undefined : eq(projectMember.userId, userId),
				),
			)
			.orderBy(
				asc(sql`${project.name} collate "pt-BR-x-icu"`),
				asc(project.id),
			);
	}

	async deleteProjectMemberships(
		organizationId: string,
		userId: string,
	): Promise<void> {
		await this.txHost.tx
			.delete(projectMember)
			.where(
				and(
					eq(projectMember.userId, userId),
					inArray(
						projectMember.projectId,
						this.txHost.tx
							.select({ id: project.id })
							.from(project)
							.where(eq(project.organizationId, organizationId)),
					),
				),
			);
	}

	async deleteSessions(userId: string): Promise<void> {
		await this.txHost.tx.delete(session).where(eq(session.userId, userId));
	}
}
