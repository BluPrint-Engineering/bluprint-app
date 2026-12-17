import {
	ProjectSort,
	ProjectStatus,
	ProjectStatusFilter,
} from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import {
	and,
	asc,
	count,
	desc,
	eq,
	exists,
	getTableColumns,
	isNotNull,
	or,
	sql,
} from "drizzle-orm";
import { user } from "../auth/auth.entity";
import { alias } from "drizzle-orm/pg-core";
import { containsIgnoringAccents } from "../db/contains-ignoring-accents";
import { DatabaseAdapter } from "../db/database.module";
import { insertDefaultDisciplines } from "../disciplines/default-disciplines";
import { member } from "../members/member.entity";
import { projectMember } from "../project-members/project-member.entity";
import { newestFirst, newSince } from "./new-projects/new-since";
import { project } from "./project.entity";
import { projectUse } from "./project-use.entity";

function nameContains(q: string) {
	return q === "" ? undefined : containsIgnoringAccents(project.name, q);
}

export type ProjectRow = typeof project.$inferSelect;
export type ProjectWithDeliverer = ProjectRow & {
	deliveredByName: string | null;
};

const deliverer = alias(user, "deliverer");

@Injectable()
export class ProjectsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	private visibleProjects(
		userId: string,
		{ q = "", managerId }: { q?: string; managerId?: string | undefined } = {},
	) {
		const managerOf = alias(projectMember, "manager_of");
		return this.txHost.tx.$with("visible").as(
			this.txHost.tx
				.select({
					id: project.id,
					name: project.name,
					createdAt: project.createdAt,
					status: project.status,
					lastActivityAt: project.lastActivityAt,
					lastUsedAt: projectUse.lastUsedAt,
					reservedUnits: project.reservedUnits,
					deliveredAt: project.deliveredAt,
					deliveredByName: sql<string | null>`${deliverer.name}`.as(
						"delivered_by_name",
					),
					effectiveRole: projectMember.role,
					newSince: newSince().as("new_since"),
				})
				.from(project)
				// tenant isolation boundary: without it, a project_member row alone reaches another organization's project
				.innerJoin(
					member,
					and(
						eq(member.organizationId, project.organizationId),
						eq(member.userId, userId),
					),
				)
				.leftJoin(
					projectMember,
					and(
						eq(projectMember.projectId, project.id),
						eq(projectMember.userId, userId),
					),
				)
				.leftJoin(deliverer, eq(deliverer.id, project.deliveredBy))
				.leftJoin(
					projectUse,
					and(
						eq(projectUse.projectId, project.id),
						eq(projectUse.userId, userId),
					),
				)
				.where(
					and(
						or(isNotNull(projectMember.id), eq(member.role, "admin")),
						nameContains(q),
						managerId
							? exists(
									this.txHost.tx
										.select({ one: sql`1` })
										.from(managerOf)
										.where(
											and(
												eq(managerOf.projectId, project.id),
												eq(managerOf.userId, managerId),
												eq(managerOf.role, "manager"),
											),
										),
								)
							: undefined,
					),
				),
		);
	}

	async findVisible(userId: string, projectId: string) {
		const visible = this.visibleProjects(userId);
		const [found] = await this.txHost.tx
			.with(visible)
			.select()
			.from(visible)
			.where(eq(visible.id, projectId));

		return found;
	}

	/** `offset` counts projects, not pages. */
	async listVisible(
		userId: string,
		{
			q,
			status,
			sort,
			limit,
			offset,
			managerId,
		}: {
			q: string;
			status: ProjectStatusFilter;
			sort: ProjectSort;
			limit: number;
			offset: number;
			managerId?: string | undefined;
		},
	) {
		const visible = this.visibleProjects(userId, { q, managerId });

		// the id tiebreak keeps pages stable: rows created in one transaction share created_at, and names repeat
		const order = {
			myUse: [
				newestFirst(visible.newSince),
				sql`${visible.lastUsedAt} desc nulls last`,
				desc(visible.lastActivityAt),
				desc(visible.id),
			],
			recent: [desc(visible.createdAt), desc(visible.id)],
			// ICU compares letters before accents and case, so "Árvore" and "árvore" sort among the A's
			name: [asc(sql`${visible.name} collate "pt-BR-x-icu"`), asc(visible.id)],
			activity: [desc(visible.lastActivityAt), desc(visible.id)],
		}[sort];

		const inStatus = status === "all" ? undefined : eq(visible.status, status);

		const [items, [counted], perStatus] = await Promise.all([
			this.txHost.tx
				.with(visible)
				.select()
				.from(visible)
				.where(inStatus)
				.orderBy(...order)
				.limit(limit)
				.offset(offset),
			this.txHost.tx
				.with(visible)
				.select({ total: count() })
				.from(visible)
				.where(inStatus),
			// the status filter stays out: these counts say what the other statuses hold
			this.txHost.tx
				.with(visible)
				.select({ status: visible.status, total: count() })
				.from(visible)
				.groupBy(visible.status),
		]);

		const counts: Record<ProjectStatus, number> = { active: 0, delivered: 0 };
		for (const row of perStatus) counts[row.status] = row.total;

		return { items, total: counted!.total, counts };
	}

	async listManagers(organizationId: string) {
		return (
			this.txHost.tx
				.select({ id: user.id, name: user.name })
				.from(projectMember)
				.innerJoin(project, eq(project.id, projectMember.projectId))
				// a project_member row alone can name someone from another organization
				.innerJoin(
					member,
					and(
						eq(member.userId, projectMember.userId),
						eq(member.organizationId, project.organizationId),
					),
				)
				.innerJoin(user, eq(user.id, projectMember.userId))
				.where(
					and(
						eq(project.organizationId, organizationId),
						eq(projectMember.role, "manager"),
					),
				)
				// grouped rather than DISTINCT: Postgres wants an ORDER BY expression in the DISTINCT list
				.groupBy(user.id, user.name)
				.orderBy(asc(sql`${user.name} collate "pt-BR-x-icu"`), asc(user.id))
		);
	}

	async renameActive(projectId: string, name: string) {
		const [renamed] = await this.txHost.tx
			.update(project)
			.set({ name })
			.where(and(eq(project.id, projectId), eq(project.status, "active")))
			.returning({ name: project.name });

		return renamed;
	}

	async deliver(projectId: string, deliveredBy: string, reservedUnits: number) {
		await this.txHost.tx
			.update(project)
			.set({
				status: "delivered",
				deliveredBy,
				deliveredAt: sql`now()`,
				reservedUnits,
			})
			.where(eq(project.id, projectId));
	}

	async setReservedUnits(projectId: string, reservedUnits: number) {
		await this.txHost.tx
			.update(project)
			.set({ reservedUnits })
			.where(eq(project.id, projectId));
	}

	async recordUse(
		userId: string,
		projectIds: readonly string[],
	): Promise<void> {
		await this.txHost.tx
			.insert(projectUse)
			.values(
				projectIds.map((projectId) => ({
					userId,
					projectId,
					lastUsedAt: sql`now()`,
				})),
			)
			.onConflictDoUpdate({
				target: [projectUse.userId, projectUse.projectId],
				set: { lastUsedAt: sql`now()` },
				setWhere: sql`${projectUse.lastUsedAt} < now() - interval '5 minutes'`,
			});
	}

	async touch(projectId: string): Promise<void> {
		await this.txHost.tx
			.update(project)
			.set({ lastActivityAt: sql`now()` })
			.where(eq(project.id, projectId));
	}

	async touchAt(projectId: string, at: Date): Promise<void> {
		await this.txHost.tx
			.update(project)
			.set({ lastActivityAt: sql`greatest(${project.lastActivityAt}, ${at})` })
			.where(eq(project.id, projectId));
	}

	async findByIdInAnyOrganization(projectId: string) {
		const [found] = await this.txHost.tx
			.select({ ...getTableColumns(project), deliveredByName: deliverer.name })
			.from(project)
			.leftJoin(deliverer, eq(deliverer.id, project.deliveredBy))
			.where(eq(project.id, projectId));

		return found;
	}

	async insert(values: {
		organizationId: string;
		name: string;
		reservedUnits: number;
		status?: ProjectStatus | undefined;
		deliveredBy?: string | undefined;
		deliveredAt?: Date | undefined;
	}): Promise<ProjectRow> {
		const [created] = await this.txHost.tx
			.insert(project)
			.values(values)
			.returning();
		await insertDefaultDisciplines(this.txHost.tx, created!.id);

		return created!;
	}

	async insertIfAbsent(values: {
		id: string;
		organizationId: string;
		name: string;
		reservedUnits: number;
	}): Promise<ProjectRow | undefined> {
		const [created] = await this.txHost.tx
			.insert(project)
			.values(values)
			.onConflictDoNothing({ target: project.id })
			.returning();
		if (created) await insertDefaultDisciplines(this.txHost.tx, created.id);

		return created;
	}
}
