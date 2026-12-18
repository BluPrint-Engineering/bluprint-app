import type {
	DefaultRole,
	EffectiveRole,
	TeamAdmin,
	TeamMember,
} from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { user } from "../auth/auth.entity";
import { DatabaseAdapter } from "../db/database.module";
import { member } from "../members/member.entity";
import { project } from "../projects/project.entity";
import { projectMember } from "./project-member.entity";

export interface Person {
	name: string;
	image: string | null;
	defaultRole: DefaultRole;
	projectRole: EffectiveRole | null;
}

const byName = sql`${user.name} collate "pt-BR-x-icu"`;

@Injectable()
export class ProjectMembersRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	listMembers(projectId: string): Promise<TeamMember[]> {
		return this.txHost.tx
			.select({
				userId: projectMember.userId,
				name: user.name,
				image: user.image,
				role: projectMember.role,
			})
			.from(projectMember)
			.innerJoin(project, eq(project.id, projectMember.projectId))
			.innerJoin(
				member,
				and(
					eq(member.userId, projectMember.userId),
					eq(member.organizationId, project.organizationId),
				),
			)
			.innerJoin(user, eq(user.id, projectMember.userId))
			.where(eq(projectMember.projectId, projectId))
			.orderBy(
				desc(eq(projectMember.role, "manager")),
				asc(byName),
				asc(user.id),
			);
	}

	listAdmins(projectId: string): Promise<TeamAdmin[]> {
		return this.txHost.tx
			.select({ userId: user.id, name: user.name, image: user.image })
			.from(project)
			.innerJoin(member, eq(member.organizationId, project.organizationId))
			.innerJoin(user, eq(user.id, member.userId))
			.where(and(eq(project.id, projectId), eq(member.role, "admin")))
			.orderBy(asc(byName), asc(user.id));
	}

	async lockPerson(
		projectId: string,
		userId: string,
	): Promise<Person | undefined> {
		const [found] = await this.txHost.tx
			.select({
				name: user.name,
				image: user.image,
				defaultRole: member.role,
				projectRole: projectMember.role,
			})
			.from(project)
			.innerJoin(
				member,
				and(
					eq(member.organizationId, project.organizationId),
					eq(member.userId, userId),
				),
			)
			.innerJoin(user, eq(user.id, member.userId))
			.leftJoin(
				projectMember,
				and(
					eq(projectMember.projectId, project.id),
					eq(projectMember.userId, userId),
				),
			)
			.where(eq(project.id, projectId))
			.for("share", { of: member });

		return found;
	}

	async setRole(
		projectId: string,
		userId: string,
		role: EffectiveRole,
	): Promise<void> {
		await this.txHost.tx
			.insert(projectMember)
			.values({ projectId, userId, role })
			.onConflictDoUpdate({
				target: [projectMember.projectId, projectMember.userId],
				set: { role },
			});
	}

	async remove(projectId: string, userId: string): Promise<void> {
		await this.txHost.tx
			.delete(projectMember)
			.where(
				and(
					eq(projectMember.projectId, projectId),
					eq(projectMember.userId, userId),
				),
			);
	}
}
