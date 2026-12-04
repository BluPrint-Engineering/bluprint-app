import { LOCATION_NOT_FOUND, type SubtreeDisciplines } from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { ProblemException } from "../../common/problems/problem.exception";
import { LocationDisciplinesService } from "../../disciplines/location-disciplines/location-disciplines.service";
import { ProjectsService } from "../../projects/projects.service";
import { LocationReadsRepository } from "../location-reads.repository";

@Injectable()
export class SubtreeDisciplinesService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly reads: LocationReadsRepository,
		private readonly locationDisciplines: LocationDisciplinesService,
	) {}

	async read(
		userId: string,
		projectId: string,
		locationId: string,
	): Promise<SubtreeDisciplines> {
		await this.projects.findVisible(userId, projectId);

		const subtree = await this.reads.listSubtree(projectId, locationId);
		if (subtree.length === 0) {
			throw new ProblemException({
				status: 404,
				code: LOCATION_NOT_FOUND,
				detail: "The location does not exist in this project.",
			});
		}

		const reached = subtree.filter(
			({ type }) => type === "unit" || type === "common_area",
		);
		return {
			disciplines: await this.locationDisciplines.whereEachApplies(
				projectId,
				reached,
			),
		};
	}
}
