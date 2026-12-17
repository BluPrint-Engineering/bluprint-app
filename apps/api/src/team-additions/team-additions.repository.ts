import {
	type EffectiveRole,
	PEOPLE_SEARCH_LIMIT,
	type ProjectStatus,
	type TeamAdditionPerson,
	type TeamAdditionProject,
} from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, exists, inArray, or, sql } from "drizzle-orm";
import { user } from "../auth/auth.entity";
import { containsIgnoringAccents } from "../db/contains-ignoring-accents";
import { DatabaseAdapter } from "../db/database.module";
import { member } from "../members/member.entity";
import { projectMember } from "../project-members/project-member.entity";
import { project } from "../projects/project.entity";
import { projectUse } from "../projects/project-use.entity";

export type LockedProject = {
	id: string;
	status: ProjectStatus;
	callerRole: EffectiveRole | null;
};

export type NewMembership = {
	projectId: string;
	userId: string;
	role: EffectiveRole;
	addedBy: string;
};

@Injectable()
export class TeamAdditionsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	searchPeople(
		organizationId: string,
		q: string,
	): Promise<TeamAdditionPerson[]> {
		return this.txHost.tx
			.select({ userId: user.id, name: user.name, role: member.role })
			.from(member)
			.innerJoin(user, eq(user.id, member.userId))
			.where(
				and(
					eq(member.organizationId, organizationId),
					or(
						containsIgnoringAccents(user.name, q),
						eq(sql`lower(${user.email})`, q.toLowerCase()),
					),
				),
			)
			.orderBy(asc(sql`${user.name} collate "pt-BR-x-icu"`), asc(user.id))
			.limit(PEOPLE_SEARCH_LIMIT);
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
		callerId: string,
		projectIds: string[],
	): Promise<LockedProject[]> {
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

	insertIfAbsent(
		memberships: NewMembership[],
	): Promise<{ id: string; projectId: string; userId: string }[]> {
		return this.txHost.tx
			.insert(projectMember)
			.values(memberships)
			.onConflictDoNothing({
				target: [projectMember.projectId, projectMember.userId],
			})
			.returning({
				id: projectMember.id,
				projectId: projectMember.projectId,
				userId: projectMember.userId,
			});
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
							inArray(projectMember.id, membershipIds),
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
