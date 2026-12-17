import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { DatabaseAdapter } from "../../db/database.module";
import { location } from "../../structure/location.entity";
import { pin } from "../pin.entity";

const pendingPins = sql<number>`count(*)::int`;

@Injectable()
export class PinCountsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	byLocation(projectId: string) {
		return this.pending(eq(pin.projectId, projectId), pin.locationId);
	}

	byDiscipline(projectId: string, locationId: string) {
		return this.pending(
			and(eq(pin.projectId, projectId), eq(pin.locationId, locationId)),
			pin.disciplineId,
		);
	}

	byPlan(projectId: string, planIds: readonly string[]) {
		return this.pendingById(projectId, pin.planId, planIds);
	}

	byContractor(projectId: string, contractorIds: readonly string[]) {
		return this.pendingById(projectId, pin.contractorId, contractorIds);
	}

	async locationInProject(
		projectId: string,
		locationId: string,
	): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: location.id })
			.from(location)
			.where(
				and(eq(location.id, locationId), eq(location.projectId, projectId)),
			);
		return found !== undefined;
	}

	private pending(
		scope: SQL | undefined,
		column: typeof pin.locationId | typeof pin.disciplineId,
	) {
		return this.txHost.tx
			.select({ id: column, pendingPins })
			.from(pin)
			.where(and(scope, eq(pin.status, "pending")))
			.groupBy(column)
			.orderBy(asc(column));
	}

	private async pendingById(
		projectId: string,
		column: typeof pin.planId | typeof pin.contractorId,
		ids: readonly string[],
	): Promise<Map<string, number>> {
		if (ids.length === 0) return new Map();

		const rows = await this.txHost.tx
			.select({ id: column, pendingPins })
			.from(pin)
			.where(
				and(
					eq(pin.projectId, projectId),
					inArray(column, [...ids]),
					eq(pin.status, "pending"),
				),
			)
			.groupBy(column);
		return new Map(
			rows.flatMap((row) =>
				row.id === null ? [] : [[row.id, row.pendingPins]],
			),
		);
	}
}
