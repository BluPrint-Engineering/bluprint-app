import type { DisciplineType, LocationType } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { discipline } from "../disciplines/discipline.entity";
import { location } from "../structure/location.entity";
import { plan } from "./plan.entity";

export type PlanRow = typeof plan.$inferSelect;
export type NewPlanRow = Omit<typeof plan.$inferInsert, "id" | "supersededAt">;

export interface PlanDiscipline {
	id: string;
	type: DisciplineType;
	hasOwnPlan: boolean;
}

export interface PlanLocation {
	id: string;
	type: LocationType;
}

@Injectable()
export class PlansRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async findDiscipline(
		projectId: string,
		disciplineId: string,
	): Promise<PlanDiscipline | undefined> {
		const [found] = await this.txHost.tx
			.select({
				id: discipline.id,
				type: discipline.type,
				hasOwnPlan: discipline.hasOwnPlan,
			})
			.from(discipline)
			.where(
				and(
					eq(discipline.projectId, projectId),
					eq(discipline.id, disciplineId),
				),
			);

		return found;
	}

	findLocations(
		projectId: string,
		locationIds: readonly string[],
	): Promise<PlanLocation[]> {
		return this.txHost.tx
			.select({ id: location.id, type: location.type })
			.from(location)
			.where(
				and(
					eq(location.projectId, projectId),
					inArray(location.id, [...locationIds]),
				),
			);
	}

	listCurrent(
		projectId: string,
		disciplineId: string,
		locationIds: readonly string[],
	): Promise<PlanRow[]> {
		return this.txHost.tx
			.select()
			.from(plan)
			.where(
				and(
					eq(plan.projectId, projectId),
					eq(plan.disciplineId, disciplineId),
					inArray(plan.locationId, [...locationIds]),
					isNull(plan.supersededAt),
				),
			);
	}

	async writeTime(): Promise<Date> {
		const { rows } = await this.txHost.tx.execute<{ at: Date }>(
			sql`select clock_timestamp() as at`,
		);

		return new Date(rows[0]!.at);
	}

	async supersede(
		projectId: string,
		disciplineId: string,
		locationIds: readonly string[],
		at: Date,
	): Promise<void> {
		if (locationIds.length === 0) return;

		await this.txHost.tx
			.update(plan)
			.set({ supersededAt: at })
			.where(
				and(
					eq(plan.projectId, projectId),
					eq(plan.disciplineId, disciplineId),
					inArray(plan.locationId, [...locationIds]),
					isNull(plan.supersededAt),
				),
			);
	}

	async insert(rows: readonly NewPlanRow[]): Promise<PlanRow[]> {
		if (rows.length === 0) return [];

		return this.txHost.tx
			.insert(plan)
			.values([...rows])
			.returning();
	}

	listAt(projectId: string, locationId: string): Promise<PlanRow[]> {
		return this.txHost.tx
			.select({ plan })
			.from(plan)
			.innerJoin(discipline, eq(discipline.id, plan.disciplineId))
			.where(
				and(eq(plan.projectId, projectId), eq(plan.locationId, locationId)),
			)
			.orderBy(
				asc(discipline.type),
				asc(discipline.createdAt),
				asc(discipline.id),
				sql`${plan.supersededAt} desc nulls first`,
				desc(plan.uploadedAt),
				desc(plan.id),
			)
			.then((rows) => rows.map((row) => row.plan));
	}

	async rename(
		projectId: string,
		planId: string,
		name: string,
	): Promise<PlanRow | undefined> {
		const [renamed] = await this.txHost.tx
			.update(plan)
			.set({ name })
			.where(and(eq(plan.projectId, projectId), eq(plan.id, planId)))
			.returning();

		return renamed;
	}
}
