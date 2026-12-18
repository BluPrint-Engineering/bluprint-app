import {
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	PROJECT_DELIVERED,
	type ProjectAccessRole,
	type ProjectTeam,
	type SetTeamRole,
	TEAM_MEMBER_NOT_FOUND,
	type TeamMember,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { ProjectsService } from "../projects/projects.service";
import { UnitsService } from "../units/units.service";
import {
	type Person,
	ProjectMembersRepository,
} from "./project-members.repository";

@Injectable()
export class ProjectMembersService {
	constructor(
		private readonly projects: ProjectsService,
		private readonly units: UnitsService,
		private readonly team: ProjectMembersRepository,
	) {}

	async list(userId: string, projectId: string): Promise<ProjectTeam> {
		await this.projects.findVisible(userId, projectId);

		const [members, admins] = await Promise.all([
			this.team.listMembers(projectId),
			this.team.listAdmins(projectId),
		]);

		return { members, admins };
	}

	@Transactional()
	async setRole(
		userId: string,
		projectId: string,
		personId: string,
		{ role }: SetTeamRole,
	): Promise<TeamMember> {
		const caller = await this.beginWrite(
			userId,
			projectId,
			(callerRole) =>
				callerRole === "admin" ||
				(callerRole === "manager" && role === "assistant"),
		);
		const person = await this.requirePerson(projectId, personId);
		if (caller === "manager" && person.projectRole === "manager") {
			throw new ForbiddenException();
		}

		await this.team.setRole(projectId, personId, role);

		return { userId: personId, name: person.name, image: person.image, role };
	}

	@Transactional()
	async remove(
		userId: string,
		projectId: string,
		personId: string,
	): Promise<void> {
		const caller = await this.beginWrite(
			userId,
			projectId,
			(callerRole) => callerRole !== "assistant",
		);
		const person = await this.requirePerson(projectId, personId);
		if (person.projectRole === null) {
			throw new ProblemException({
				status: 404,
				code: TEAM_MEMBER_NOT_FOUND,
				detail: "The person is not on this project's team.",
			});
		}
		if (caller === "manager" && person.projectRole !== "assistant") {
			throw new ForbiddenException();
		}

		await this.team.remove(projectId, personId);
	}

	private async beginWrite(
		userId: string,
		projectId: string,
		allows: (callerRole: ProjectAccessRole) => boolean,
	): Promise<ProjectAccessRole> {
		const locked = await this.units.lockProject(projectId);
		const { role } = await this.projects.findVisible(userId, projectId);
		if (!allows(role)) {
			throw new ForbiddenException();
		}
		if (locked.status === "delivered") {
			throw new ProblemException({
				status: 409,
				code: PROJECT_DELIVERED,
				detail: "The project was delivered, so its team can no longer change.",
			});
		}

		return role;
	}

	private async requirePerson(
		projectId: string,
		personId: string,
	): Promise<Person> {
		const person = await this.team.lockPerson(projectId, personId);
		if (!person) {
			throw new ProblemException({
				status: 404,
				code: PERSON_NOT_FOUND,
				detail: "The person is not in the project's organization.",
			});
		}
		if (person.defaultRole === "admin") {
			throw new ProblemException({
				status: 409,
				code: PERSON_IS_ADMIN,
				detail:
					"The person is an admin of the organization and already reaches every project.",
			});
		}

		return person;
	}
}
