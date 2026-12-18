import {
	type EffectiveRole,
	PEOPLE_SEARCH_LIMIT,
	type ProjectStatus,
	type TeamAdditionPerson,
	type TeamAdditionProject,
} from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import {
	and,
	asc,
	desc,
	eq,
	exists,
	inArray,
	or,
	type SQLWrapper,
	sql,
} from "drizzle-orm";
import { user } from "../auth/auth.entity";
import { containsIgnoringAccents } from "../db/contains-ignoring-accents";
import { DatabaseAdapter } from "../db/database.module";
import { member } from "../members/member.entity";
import { projectMember } from "../project-members/project-member.entity";
import { project } from "../projects/project.entity";
import { projectUse } from "../projects/project-use.entity";

export type LockedProject = { id: string; status: ProjectStatus };

export type NewMembership = {
	projectId: string;
	userId: string;
	role: EffectiveRole;
	addedBy: string;
};

// Postgres binds at most 65,535 parameters per statement, and a membership row binds 4
const MEMBERSHIPS_PER_INSERT = 1000;

@Injectable()
export class TeamAdditionsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	searchPeople(
		organizationId: string,
		q: string,
	): Promise<TeamAdditionPerson[]> {
		const byName = (name: SQLWrapper) => sql`${name} collate "pt-BR-x-icu"`;
		const exactEmail = eq(sql`lower(${user.email})`, q.toLowerCase());
		const found = this.txHost.tx
			.select({
				userId: user.id,
				name: user.name,
				image: user.image,
				role: member.role,
			})
			.from(member)
			.innerJoin(user, eq(user.id, member.userId))
			.where(
				and(
					eq(member.organizationId, organizationId),
					or(containsIgnoringAccents(user.name, q), exactEmail),
				),
			)
			// the exact e-mail keeps its place among the 20 however many names sort before it
			.orderBy(desc(exactEmail), asc(byName(user.name)), asc(user.id))
			.limit(PEOPLE_SEARCH_LIMIT)
			.as("found");

		return this.txHost.tx
			.select()
			.from(found)
			.orderBy(asc(byName(found.name)), asc(found.userId));
	}

	listInProgress(
		organizationId: string,
		managerId?: string,
	): Promise<TeamAdditionProject[]> {
		return this.txHost.tx
			.select({ id: project.id, name: project.name })
			.from(project)
			.where(
				and(
					eq(project.organizationId, organizationId),
					eq(project.status, "active"),
					managerId === undefined ? undefined : this.manages(managerId),
				),
			)
			.orderBy(
				asc(sql`${project.name} collate "pt-BR-x-icu"`),
				asc(project.id),
			);
	}

	async managesAnyInProgress(
		organizationId: string,
		userId: string,
	): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: project.id })
			.from(project)
			.where(
				and(
					eq(project.organizationId, organizationId),
					eq(project.status, "active"),
					this.manages(userId),
				),
			)
			.limit(1);

		return found !== undefined;
	}

	lockProjects(
		organizationId: string,
		projectIds: string[],
	): Promise<LockedProject[]> {
		return this.txHost.tx
			.select({ id: project.id, status: project.status })
			.from(project)
			.where(
				and(
					eq(project.organizationId, organizationId),
					inArray(project.id, projectIds),
				),
			)
			.orderBy(asc(project.id))
			.for("share");
	}

	rolesOn(
		userId: string,
		projectIds: string[],
	): Promise<{ projectId: string; role: EffectiveRole }[]> {
		return this.txHost.tx
			.select({ projectId: projectMember.projectId, role: projectMember.role })
			.from(projectMember)
			.where(
				and(
					eq(projectMember.userId, userId),
					inArray(projectMember.projectId, projectIds),
				),
			);
	}

	async insertIfAbsent(
		memberships: NewMembership[],
	): Promise<{ id: string; projectId: string; userId: string }[]> {
		const inserted: { id: string; projectId: string; userId: string }[] = [];
		for (let i = 0; i < memberships.length; i += MEMBERSHIPS_PER_INSERT) {
			inserted.push(
				...(await this.txHost.tx
					.insert(projectMember)
					.values(memberships.slice(i, i + MEMBERSHIPS_PER_INSERT))
					.onConflictDoNothing({
						target: [projectMember.projectId, projectMember.userId],
					})
					.returning({
						id: projectMember.id,
						projectId: projectMember.projectId,
						userId: projectMember.userId,
					})),
			);
		}

		return inserted;
	}

	async forgetUse(membershipIds: string[]): Promise<void> {
		if (membershipIds.length === 0) return;
		await this.txHost.tx.delete(projectUse).where(
			exists(
				this.txHost.tx
					.select({ id: projectMember.id })
					.from(projectMember)
					.where(
						and(
							sql`${projectMember.id} = any(${sql.param(membershipIds)}::uuid[])`,
							eq(projectMember.userId, projectUse.userId),
							eq(projectMember.projectId, projectUse.projectId),
						),
					),
			),
		);
	}

	private manages(userId: string) {
		return exists(
			this.txHost.tx
				.select({ id: projectMember.id })
				.from(projectMember)
				.where(
					and(
						eq(projectMember.projectId, project.id),
						eq(projectMember.userId, userId),
						eq(projectMember.role, "manager"),
					),
				),
		);
	}
}
