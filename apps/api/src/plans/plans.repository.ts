import type { DisciplineType, LocationType } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import {
	and,
	asc,
	desc,
	eq,
	inArray,
	isNotNull,
	isNull,
	notExists,
	or,
	sql,
} from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { discipline } from "../disciplines/discipline.entity";
import { storedFile } from "../files/stored-file.entity";
import { pinPhoto } from "../pins/pin-photo.entity";
import { pin } from "../pins/pin.entity";
import { location } from "../structure/location.entity";
import { plan } from "./plan.entity";

export type PlanRow = typeof plan.$inferSelect;
export type ListedPlanRow = PlanRow & { storageKey: string };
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

	listAt(projectId: string, locationId: string): Promise<ListedPlanRow[]> {
		return this.txHost.tx
			.select({ plan, storageKey: storedFile.storageKey })
			.from(plan)
			.innerJoin(discipline, eq(discipline.id, plan.disciplineId))
			.innerJoin(storedFile, eq(storedFile.id, plan.fileId))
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
			.then((rows) =>
				rows.map((row) => ({ ...row.plan, storageKey: row.storageKey })),
			);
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

	async find(projectId: string, planId: string): Promise<PlanRow | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(plan)
			.where(and(eq(plan.projectId, projectId), eq(plan.id, planId)));

		return found;
	}

	async hasPins(projectId: string, planId: string): Promise<boolean> {
		const count = await this.txHost.tx.$count(
			pin,
			and(eq(pin.projectId, projectId), eq(pin.planId, planId)),
		);

		return count > 0;
	}

	async deleteWithPins(projectId: string, planId: string): Promise<string[]> {
		const pinsOnPlan = this.txHost.tx
			.select({ id: pin.id })
			.from(pin)
			.where(and(eq(pin.projectId, projectId), eq(pin.planId, planId)));
		const photos = await this.txHost.tx
			.delete(pinPhoto)
			.where(
				and(
					eq(pinPhoto.projectId, projectId),
					inArray(pinPhoto.pinId, pinsOnPlan),
				),
			)
			.returning({
				fileId: pinPhoto.fileId,
				thumbnailId: pinPhoto.thumbnailId,
			});
		await this.txHost.tx
			.delete(pin)
			.where(and(eq(pin.projectId, projectId), eq(pin.planId, planId)));
		await this.txHost.tx
			.delete(plan)
			.where(and(eq(plan.projectId, projectId), eq(plan.id, planId)));

		return photos.flatMap(({ fileId, thumbnailId }) => [fileId, thumbnailId]);
	}

	async promoteNewestRevision({
		projectId,
		locationId,
		disciplineId,
	}: Pick<
		PlanRow,
		"projectId" | "locationId" | "disciplineId"
	>): Promise<void> {
		const newest = this.txHost.tx
			.select({ id: plan.id })
			.from(plan)
			.where(
				and(
					eq(plan.projectId, projectId),
					eq(plan.locationId, locationId),
					eq(plan.disciplineId, disciplineId),
					isNotNull(plan.supersededAt),
				),
			)
			.orderBy(desc(plan.supersededAt), desc(plan.uploadedAt), desc(plan.id))
			.limit(1);

		await this.txHost.tx
			.update(plan)
			.set({ supersededAt: null })
			.where(inArray(plan.id, newest));
	}

	async unusedFiles(
		projectId: string,
		fileIds: readonly string[],
	): Promise<string[]> {
		if (fileIds.length === 0) return [];

		const db = this.txHost.tx;
		const unused = await db
			.select({ id: storedFile.id })
			.from(storedFile)
			.where(
				and(
					eq(storedFile.projectId, projectId),
					inArray(storedFile.id, [...fileIds]),
					notExists(
						db
							.select({ one: sql`1` })
							.from(plan)
							.where(eq(plan.fileId, storedFile.id)),
					),
					notExists(
						db
							.select({ one: sql`1` })
							.from(pinPhoto)
							.where(
								or(
									eq(pinPhoto.fileId, storedFile.id),
									eq(pinPhoto.thumbnailId, storedFile.id),
								),
							),
					),
				),
			);

		return unused.map(({ id }) => id);
	}
}
