import type { NewProject } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { user } from "../../auth/auth.entity";
import { DatabaseAdapter } from "../../db/database.module";
import { member } from "../../members/member.entity";
import { projectMember } from "../../project-members/project-member.entity";
import { project } from "../project.entity";
import { projectUse } from "../project-use.entity";
import { isNewMembership } from "./new-since";

export type UnnoticedProject = NewProject & { membershipId: string };

const adder = alias(user, "adder");

@Injectable()
export class NewProjectsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	listUnnoticed(userId: string): Promise<UnnoticedProject[]> {
		return this.txHost.tx
			.select({
				membershipId: projectMember.id,
				id: project.id,
				name: project.name,
				addedBy: adder.name,
				addedByImage: adder.image,
			})
			.from(projectMember)
			.innerJoin(project, eq(project.id, projectMember.projectId))
			.innerJoin(
				member,
				and(
					eq(member.organizationId, project.organizationId),
					eq(member.userId, projectMember.userId),
				),
			)
			.innerJoin(adder, eq(adder.id, projectMember.addedBy))
			.leftJoin(
				projectUse,
				and(
					eq(projectUse.projectId, projectMember.projectId),
					eq(projectUse.userId, projectMember.userId),
				),
			)
			.where(
				and(
					eq(projectMember.userId, userId),
					isNull(projectMember.noticeDismissedAt),
					isNewMembership(),
				),
			)
			.orderBy(desc(projectMember.createdAt), asc(project.id));
	}

	async markNoticed(membershipIds: string[]): Promise<void> {
		if (membershipIds.length === 0) return;
		await this.txHost.tx
			.update(projectMember)
			.set({ noticeDismissedAt: sql`now()` })
			.where(inArray(projectMember.id, membershipIds));
	}
}
