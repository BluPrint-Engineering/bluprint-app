import type { NewProjectList } from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { NewProjectsRepository } from "./new-projects.repository";

@Injectable()
export class NewProjectsService {
	constructor(private readonly newProjects: NewProjectsRepository) {}

	async list(userId: string): Promise<NewProjectList> {
		const rows = await this.newProjects.listUnnoticed(userId);

		return {
			projects: rows.map(({ id, name, addedBy, addedByImage }) => ({
				id,
				name,
				addedBy,
				addedByImage,
			})),
		};
	}

	@Transactional()
	async dismiss(userId: string): Promise<void> {
		const rows = await this.newProjects.listUnnoticed(userId);
		await this.newProjects.markNoticed(
			rows.map(({ membershipId }) => membershipId),
		);
	}
}
