import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, inArray, ne, sql } from "drizzle-orm";
import { comparableNameSql } from "../db/comparable-name";
import { DatabaseAdapter } from "../db/database.module";
import { discipline } from "../disciplines/discipline.entity";
import { contractorDiscipline } from "./contractor-discipline.entity";
import { contractor } from "./contractor.entity";

export type ContractorRow = typeof contractor.$inferSelect;

@Injectable()
export class ContractorsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	list(projectId: string): Promise<ContractorRow[]> {
		return this.txHost.tx
			.select()
			.from(contractor)
			.where(eq(contractor.projectId, projectId))
			.orderBy(
				sql`${contractor.deactivatedAt} is not null`,
				asc(comparableNameSql(contractor.name)),
				asc(contractor.id),
			);
	}

	async find(
		projectId: string,
		contractorId: string,
	): Promise<ContractorRow | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(contractor)
			.where(
				and(
					eq(contractor.projectId, projectId),
					eq(contractor.id, contractorId),
				),
			);

		return found;
	}

	async nameTaken(
		projectId: string,
		name: string,
		exceptId?: string,
	): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: contractor.id })
			.from(contractor)
			.where(
				and(
					eq(contractor.projectId, projectId),
					sql`${comparableNameSql(contractor.name)} = ${comparableNameSql(sql`${name}::text`)}`,
					exceptId ? ne(contractor.id, exceptId) : undefined,
				),
			);

		return found !== undefined;
	}

	async insert(projectId: string, name: string): Promise<ContractorRow> {
		const [created] = await this.txHost.tx
			.insert(contractor)
			.values({ projectId, name })
			.returning();

		return created!;
	}

	async rename(contractorId: string, name: string): Promise<void> {
		await this.txHost.tx
			.update(contractor)
			.set({ name })
			.where(eq(contractor.id, contractorId));
	}

	async setDeactivation(
		contractorId: string,
		by: string | null,
	): Promise<void> {
		await this.txHost.tx
			.update(contractor)
			.set(
				by === null
					? { deactivatedAt: null, deactivatedBy: null }
					: { deactivatedAt: sql`now()`, deactivatedBy: by },
			)
			.where(eq(contractor.id, contractorId));
	}

	async disciplineIdsOf(
		projectId: string,
		contractorIds: string[],
	): Promise<Map<string, string[]>> {
		const byContractor = new Map<string, string[]>();
		if (contractorIds.length === 0) return byContractor;

		const rows = await this.txHost.tx
			.select({
				contractorId: contractorDiscipline.contractorId,
				disciplineId: contractorDiscipline.disciplineId,
			})
			.from(contractorDiscipline)
			.innerJoin(
				discipline,
				eq(discipline.id, contractorDiscipline.disciplineId),
			)
			.where(
				and(
					eq(contractorDiscipline.projectId, projectId),
					inArray(contractorDiscipline.contractorId, contractorIds),
				),
			)
			.orderBy(
				asc(discipline.type),
				asc(discipline.createdAt),
				asc(discipline.id),
			);

		for (const { contractorId, disciplineId } of rows) {
			byContractor.set(contractorId, [
				...(byContractor.get(contractorId) ?? []),
				disciplineId,
			]);
		}

		return byContractor;
	}

	async replaceDisciplines(
		projectId: string,
		contractorId: string,
		disciplineIds: string[],
	): Promise<void> {
		await this.txHost.tx
			.delete(contractorDiscipline)
			.where(eq(contractorDiscipline.contractorId, contractorId));
		if (disciplineIds.length === 0) return;

		await this.txHost.tx.insert(contractorDiscipline).values(
			disciplineIds.map((disciplineId) => ({
				contractorId,
				disciplineId,
				projectId,
			})),
		);
	}
}
