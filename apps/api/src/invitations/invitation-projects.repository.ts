import type { EffectiveRole } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { project } from "../projects/project.entity";
import { invitationProject } from "./invitation-project.entity";

export interface InvitationProjectRow {
	invitationId: string;
	projectId: string;
	name: string;
	role: EffectiveRole;
	invitedBy: string;
	cancelledAt: Date | null;
}

const byProjectName = sql`${project.name} collate "pt-BR-x-icu"`;

@Injectable()
export class InvitationProjectsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	private select() {
		return this.txHost.tx
			.select({
				invitationId: invitationProject.invitationId,
				projectId: invitationProject.projectId,
				name: project.name,
				role: invitationProject.role,
				invitedBy: invitationProject.invitedBy,
				cancelledAt: invitationProject.cancelledAt,
			})
			.from(invitationProject)
			.innerJoin(project, eq(project.id, invitationProject.projectId));
	}

	rowsOf(invitationId: string): Promise<InvitationProjectRow[]> {
		return this.select()
			.where(eq(invitationProject.invitationId, invitationId))
			.orderBy(asc(byProjectName), asc(project.id));
	}

	async liveRowsOf(invitationIds: string[]): Promise<InvitationProjectRow[]> {
		if (invitationIds.length === 0) return [];
		return this.select()
			.where(
				and(
					inArray(invitationProject.invitationId, invitationIds),
					isNull(invitationProject.cancelledAt),
				),
			)
			.orderBy(asc(byProjectName), asc(project.id));
	}

	async insert(
		invitationId: string,
		rows: { projectId: string; role: EffectiveRole; invitedBy: string }[],
	): Promise<void> {
		if (rows.length === 0) return;
		await this.txHost.tx
			.insert(invitationProject)
			.values(rows.map((row) => ({ ...row, invitationId })));
	}

	async reassign(
		invitationId: string,
		projectIds: string[],
		values: { role: EffectiveRole; invitedBy: string },
	): Promise<void> {
		if (projectIds.length === 0) return;
		await this.txHost.tx
			.update(invitationProject)
			.set({ ...values, cancelledAt: null })
			.where(
				and(
					eq(invitationProject.invitationId, invitationId),
					inArray(invitationProject.projectId, projectIds),
				),
			);
	}

	async deleteAll(invitationId: string): Promise<void> {
		await this.txHost.tx
			.delete(invitationProject)
			.where(eq(invitationProject.invitationId, invitationId));
	}

	async setCancelled(
		invitationId: string,
		projectIds: string[],
		cancelled: boolean,
	): Promise<void> {
		if (projectIds.length === 0) return;
		await this.txHost.tx
			.update(invitationProject)
			.set({ cancelledAt: cancelled ? sql`now()` : null })
			.where(
				and(
					eq(invitationProject.invitationId, invitationId),
					inArray(invitationProject.projectId, projectIds),
				),
			);
	}
}
