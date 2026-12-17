import { type SQLWrapper, sql } from "drizzle-orm";
import { projectMember } from "../../project-members/project-member.entity";
import { projectUse } from "../project-use.entity";

export function isNewMembership() {
	return sql<boolean>`(${projectMember.addedBy} is not null and (${projectUse.lastUsedAt} is null or ${projectUse.lastUsedAt} < ${projectMember.createdAt}))`;
}

export function newSince() {
	return sql<Date | null>`case when ${isNewMembership()} then ${projectMember.createdAt} end`.mapWith(
		projectMember.createdAt,
	);
}

export function newestFirst(newSinceColumn: SQLWrapper) {
	return sql`${newSinceColumn} desc nulls last`;
}
