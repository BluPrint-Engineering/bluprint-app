import {
	CONTRACTOR_NAME_TAKEN,
	CONTRACTOR_NOT_FOUND,
	type Contractor,
	type ContractorList,
	type CreateContractor,
	type UpdateContractor,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { DisciplinesService } from "../disciplines/disciplines.service";
import { PinCountsRepository } from "../pins/counts/pin-counts.repository";
import { ProjectsService } from "../projects/projects.service";
import { UnitsService } from "../units/units.service";
import {
	type ContractorRow,
	ContractorsRepository,
} from "./contractors.repository";

function toContractor(
	row: ContractorRow,
	disciplineIds: string[],
	pendingPins: number,
): Contractor {
	return {
		id: row.id,
		name: row.name,
		active: row.deactivatedAt === null,
		deactivatedAt: row.deactivatedAt?.toISOString() ?? null,
		deactivatedBy: row.deactivatedBy,
		disciplineIds,
		pendingPins,
	};
}

@Injectable()
export class ContractorsService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly disciplines: DisciplinesService,
		private readonly contractors: ContractorsRepository,
		private readonly counts: PinCountsRepository,
	) {}

	async list(userId: string, projectId: string): Promise<ContractorList> {
		await this.projects.findVisible(userId, projectId);

		const rows = await this.contractors.list(projectId);
		const disciplineIds = await this.contractors.disciplineIdsOf(
			projectId,
			rows.map(({ id }) => id),
		);

		const pending = await this.counts.byContractor(
			projectId,
			rows.map(({ id }) => id),
		);
		return {
			items: rows.map((row) =>
				toContractor(
					row,
					disciplineIds.get(row.id) ?? [],
					pending.get(row.id) ?? 0,
				),
			),
		};
	}

	@Transactional()
	async create(
		userId: string,
		projectId: string,
		{ name }: CreateContractor,
	): Promise<Contractor> {
		await this.beginWrite(userId, projectId);
		await this.assertNameFree(projectId, name);

		return toContractor(await this.contractors.insert(projectId, name), [], 0);
	}

	@Transactional()
	async update(
		userId: string,
		projectId: string,
		contractorId: string,
		{ name, disciplineIds }: UpdateContractor,
	): Promise<Contractor> {
		await this.beginWrite(userId, projectId);
		const found = await this.require(projectId, contractorId);

		if (name !== undefined && name !== found.name) {
			await this.assertNameFree(projectId, name, contractorId);
			await this.contractors.rename(contractorId, name);
		}
		if (disciplineIds !== undefined) {
			const distinct = [...new Set(disciplineIds)];
			await this.disciplines.assertSpecific(projectId, distinct);
			await this.contractors.replaceDisciplines(
				projectId,
				contractorId,
				distinct,
			);
		}

		return this.read(projectId, contractorId);
	}

	@Transactional()
	async deactivate(
		userId: string,
		projectId: string,
		contractorId: string,
	): Promise<Contractor> {
		await this.beginWrite(userId, projectId);
		const found = await this.require(projectId, contractorId);
		if (found.deactivatedAt === null) {
			await this.contractors.setDeactivation(contractorId, userId);
		}

		return this.read(projectId, contractorId);
	}

	@Transactional()
	async reactivate(
		userId: string,
		projectId: string,
		contractorId: string,
	): Promise<Contractor> {
		await this.beginWrite(userId, projectId);
		await this.require(projectId, contractorId);
		await this.contractors.setDeactivation(contractorId, null);

		return this.read(projectId, contractorId);
	}

	private async beginWrite(userId: string, projectId: string): Promise<void> {
		await this.projects.beginStructureWrite(userId, projectId);
		await this.units.lockEditable(projectId);
	}

	private async require(
		projectId: string,
		contractorId: string,
	): Promise<ContractorRow> {
		const found = await this.contractors.find(projectId, contractorId);
		if (!found) {
			throw new ProblemException({
				status: 404,
				code: CONTRACTOR_NOT_FOUND,
				detail: "The contractor does not exist in this project.",
			});
		}

		return found;
	}

	private async read(
		projectId: string,
		contractorId: string,
	): Promise<Contractor> {
		const row = await this.require(projectId, contractorId);
		const ids = await this.contractors.disciplineIdsOf(projectId, [row.id]);
		const pending = await this.counts.byContractor(projectId, [row.id]);

		return toContractor(row, ids.get(row.id) ?? [], pending.get(row.id) ?? 0);
	}

	private async assertNameFree(
		projectId: string,
		name: string,
		exceptId?: string,
	): Promise<void> {
		if (await this.contractors.nameTaken(projectId, name, exceptId)) {
			throw new ProblemException({
				status: 409,
				code: CONTRACTOR_NAME_TAKEN,
				detail: "A contractor of this name already exists in the project.",
			});
		}
	}
}
