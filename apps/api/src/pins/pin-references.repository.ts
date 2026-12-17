import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, eq, isNull } from "drizzle-orm";
import { contractorDiscipline } from "../contractors/contractor-discipline.entity";
import { contractor } from "../contractors/contractor.entity";
import { DatabaseAdapter } from "../db/database.module";
import { discipline } from "../disciplines/discipline.entity";
import { plan } from "../plans/plan.entity";
import { location } from "../structure/location.entity";
import { room } from "../structure/rooms/room.entity";

@Injectable()
export class PinReferencesRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async findPlan(projectId: string, planId: string) {
		const [found] = await this.txHost.tx
			.select({
				locationId: plan.locationId,
				locationType: location.type,
				disciplineId: plan.disciplineId,
				disciplineType: discipline.type,
				supersededAt: plan.supersededAt,
			})
			.from(plan)
			.innerJoin(location, eq(location.id, plan.locationId))
			.innerJoin(discipline, eq(discipline.id, plan.disciplineId))
			.where(and(eq(plan.projectId, projectId), eq(plan.id, planId)));

		return found;
	}

	async roomExists(locationId: string, roomId?: string): Promise<boolean> {
		const [first] = await this.txHost.tx
			.select({ id: room.id })
			.from(room)
			.where(
				and(
					eq(room.locationId, locationId),
					roomId === undefined ? undefined : eq(room.id, roomId),
				),
			)
			.limit(1);

		return first !== undefined;
	}

	async contractorServes(
		projectId: string,
		contractorId: string,
		disciplineId: string,
	): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: contractor.id })
			.from(contractor)
			.innerJoin(
				contractorDiscipline,
				eq(contractorDiscipline.contractorId, contractor.id),
			)
			.where(
				and(
					eq(contractor.projectId, projectId),
					eq(contractor.id, contractorId),
					isNull(contractor.deactivatedAt),
					eq(contractorDiscipline.disciplineId, disciplineId),
				),
			);

		return found !== undefined;
	}
}

export type PinPlan = NonNullable<
	Awaited<ReturnType<PinReferencesRepository["findPlan"]>>
>;
