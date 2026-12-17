import {
	type DisciplinePendingCounts,
	LOCATION_NOT_FOUND,
	type LocationPendingCounts,
} from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { ProblemException } from "../../common/problems/problem.exception";
import { ProjectsService } from "../../projects/projects.service";
import { PinCountsRepository } from "./pin-counts.repository";

@Injectable()
export class PinCountsService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly counts: PinCountsRepository,
	) {}

	async byLocation(
		userId: string,
		projectId: string,
	): Promise<LocationPendingCounts> {
		await this.projects.findVisible(userId, projectId);
		return {
			items: (await this.counts.byLocation(projectId)).map(
				({ id, pendingPins }) => ({
					locationId: id,
					pendingPins,
				}),
			),
		};
	}

	async byDiscipline(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<DisciplinePendingCounts> {
		await this.projects.findVisible(userId, projectId);
		if (!(await this.counts.locationInProject(projectId, locationId))) {
			throw new ProblemException({
				status: 404,
				code: LOCATION_NOT_FOUND,
				detail: "The location does not exist in this project.",
			});
		}

		return {
			items: (await this.counts.byDiscipline(projectId, locationId)).map(
				({ id, pendingPins }) => ({
					disciplineId: id,
					pendingPins,
				}),
			),
		};
	}
}
