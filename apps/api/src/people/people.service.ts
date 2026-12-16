import {
	CANNOT_REMOVE_SELF,
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	type Person,
	type PersonList,
	type UpdatePerson,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { MembersRepository } from "../members/members.repository";
import { PeopleRepository, type PersonProjectRow } from "./people.repository";

function personNotFound(): ProblemException {
	return new ProblemException({
		status: 404,
		code: PERSON_NOT_FOUND,
		detail: "The person is not a member of the caller's organization.",
	});
}

function groupByPerson(
	rows: PersonProjectRow[],
): Map<string, PersonProjectRow[]> {
	const byPerson = new Map<string, PersonProjectRow[]>();
	for (const row of rows) {
		byPerson.set(row.userId, [...(byPerson.get(row.userId) ?? []), row]);
	}
	return byPerson;
}

@Injectable()
export class PeopleService {
	constructor(
		private readonly members: MembersRepository,
		private readonly people: PeopleRepository,
	) {}

	async list(callerId: string): Promise<PersonList> {
		const organizationId = await this.adminOrganizationOf(callerId);
		const rows = await this.people.list(organizationId);
		const byPerson = groupByPerson(
			await this.people.projectsOf(organizationId),
		);

		return {
			people: rows.map((row) => ({
				...row,
				projects: (byPerson.get(row.userId) ?? []).map(
					({ projectId, name }) => ({ projectId, name }),
				),
			})),
		};
	}

	async find(callerId: string, userId: string): Promise<Person> {
		return this.read(await this.adminOrganizationOf(callerId), userId);
	}

	@Transactional()
	async changeRole(
		callerId: string,
		userId: string,
		{ role }: UpdatePerson,
	): Promise<Person> {
		const { organizationId, person } = await this.lockAdminAndPerson(
			callerId,
			userId,
		);
		if (person.role === "admin") {
			throw new ProblemException({
				status: 409,
				code: PERSON_IS_ADMIN,
				detail:
					"The person is already an admin; an admin's role cannot be changed.",
			});
		}

		await this.members.setRole(userId, role);
		if (role === "admin") {
			await this.people.deleteProjectMemberships(organizationId, userId);
		}

		return this.read(organizationId, userId);
	}

	@Transactional()
	async remove(callerId: string, userId: string): Promise<void> {
		const { organizationId } = await this.lockAdminAndPerson(callerId, userId);
		if (userId === callerId) {
			throw new ProblemException({
				status: 409,
				code: CANNOT_REMOVE_SELF,
				detail:
					"An admin cannot remove themself, so the organization always keeps an admin.",
			});
		}

		await this.people.deleteProjectMemberships(organizationId, userId);
		await this.members.delete(userId);
		await this.people.deleteSessions(userId);
	}

	private async read(organizationId: string, userId: string): Promise<Person> {
		const row = await this.people.find(organizationId, userId);
		if (!row) throw personNotFound();
		const projects = await this.people.projectsOf(organizationId, userId);

		return {
			...row,
			projects: projects.map(({ projectId, name, status, role }) => ({
				projectId,
				name,
				status,
				role,
			})),
		};
	}

	private async adminOrganizationOf(userId: string): Promise<string> {
		const membership = await this.members.findByUser(userId);
		if (membership?.role !== "admin") {
			throw new ForbiddenException();
		}

		return membership.organizationId;
	}

	private async lockAdminAndPerson(callerId: string, userId: string) {
		const organizationId = await this.adminOrganizationOf(callerId);
		const locked = await this.members.lockInOrganization(organizationId, [
			callerId,
			userId,
		]);
		if (locked.find((row) => row.userId === callerId)?.role !== "admin") {
			throw new ForbiddenException();
		}
		const person = locked.find((row) => row.userId === userId);
		if (!person) throw personNotFound();

		return { organizationId, person };
	}
}
