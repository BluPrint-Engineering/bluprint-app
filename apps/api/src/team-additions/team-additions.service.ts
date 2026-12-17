import {
	PERSON_IS_ADMIN,
	PERSON_NOT_FOUND,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
	type TeamAddition,
	type TeamAdditionPeople,
	type TeamAdditionPeopleQuery,
	type TeamAdditionProjects,
	type TeamAdditionResults,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import {
	type LockedMember,
	MembersRepository,
} from "../members/members.repository";
import {
	type LockedProject,
	TeamAdditionsRepository,
} from "./team-additions.repository";

type Caller = {
	userId: string;
	organizationId: string;
	isAdmin: boolean;
};

@Injectable()
export class TeamAdditionsService {
	constructor(
		private readonly members: MembersRepository,
		private readonly additions: TeamAdditionsRepository,
	) {}

	async searchPeople(
		userId: string,
		{ q }: TeamAdditionPeopleQuery,
	): Promise<TeamAdditionPeople> {
		const { organizationId } = await this.callerOf(userId);

		return { people: await this.additions.searchPeople(organizationId, q) };
	}

	async listProjects(userId: string): Promise<TeamAdditionProjects> {
		const caller = await this.membershipOf(userId);
		const projects = await this.additions.listInProgress(
			caller.organizationId,
			caller.isAdmin ? undefined : caller.userId,
		);
		if (!caller.isAdmin && projects.length === 0) {
			throw new ForbiddenException();
		}

		return { projects };
	}

	@Transactional()
	async add(
		userId: string,
		{ people, projectIds }: TeamAddition,
	): Promise<TeamAdditionResults> {
		const { organizationId } = await this.callerOf(userId);
		// projects before members, the order the team route locks them in, so neither waits on the other forever
		const projects = await this.additions.lockProjects(
			organizationId,
			projectIds,
		);
		const members = await this.members.lockInOrganization(organizationId, [
			userId,
			...people.map((person) => person.userId),
		]);
		const caller = lockedCaller(members, userId, organizationId);
		if (!caller.isAdmin && people.some((p) => p.role === "manager")) {
			throw new ForbiddenException();
		}
		await this.requireProjects(caller, projects, projectIds);
		requirePeople(members, people);

		const inserted = await this.additions.insertIfAbsent(
			people.flatMap((person) =>
				projectIds.map((projectId) => ({
					projectId,
					userId: person.userId,
					role: person.role,
					addedBy: userId,
				})),
			),
		);
		await this.additions.forgetUse(inserted.map(({ id }) => id));

		const added = new Set(inserted.map((row) => pairKey(row)));
		return {
			results: people.flatMap((person) =>
				projectIds.map((projectId) => ({
					userId: person.userId,
					projectId,
					outcome: added.has(pairKey({ projectId, userId: person.userId }))
						? ("added" as const)
						: ("already_member" as const),
				})),
			),
		};
	}

	private async membershipOf(userId: string): Promise<Caller> {
		const membership = await this.members.findByUser(userId);
		if (!membership) throw organizationNotFound();

		return {
			userId,
			organizationId: membership.organizationId,
			isAdmin: membership.role === "admin",
		};
	}

	private async callerOf(userId: string): Promise<Caller> {
		const caller = await this.membershipOf(userId);
		if (
			!caller.isAdmin &&
			!(await this.additions.managesAnyInProgress(
				caller.organizationId,
				userId,
			))
		) {
			throw new ForbiddenException();
		}

		return caller;
	}

	/** Reads the caller's roles only now, after the locks, so a team change that held a project is already written. */
	private async requireProjects(
		caller: Caller,
		locked: LockedProject[],
		projectIds: string[],
	): Promise<void> {
		const roles = caller.isAdmin
			? undefined
			: new Map(
					(await this.additions.rolesOn(caller.userId, projectIds)).map(
						({ projectId, role }) => [projectId, role],
					),
				);
		const visible =
			roles === undefined ? locked : locked.filter(({ id }) => roles.has(id));
		if (visible.length < projectIds.length) {
			throw new ProblemException({
				status: 404,
				code: PROJECT_NOT_FOUND,
				detail:
					"A project of the batch does not exist or is not visible to the caller.",
			});
		}
		if (
			roles !== undefined &&
			visible.some(({ id }) => roles.get(id) !== "manager")
		) {
			throw new ForbiddenException();
		}
		if (visible.some(({ status }) => status === "delivered")) {
			throw new ProblemException({
				status: 409,
				code: PROJECT_DELIVERED,
				detail:
					"A project of the batch was delivered, so its team can no longer change.",
			});
		}
	}
}

function organizationNotFound(): ProblemException {
	return new ProblemException({
		status: 404,
		code: "ORGANIZATION_NOT_FOUND",
		detail: "The caller is a member of no organization.",
	});
}

function lockedCaller(
	locked: LockedMember[],
	userId: string,
	organizationId: string,
): Caller {
	const membership = locked.find((row) => row.userId === userId);
	if (!membership) throw organizationNotFound();

	return { userId, organizationId, isAdmin: membership.role === "admin" };
}

function requirePeople(
	locked: LockedMember[],
	people: TeamAddition["people"],
): void {
	const roles = new Map(locked.map(({ userId, role }) => [userId, role]));
	if (people.some(({ userId }) => !roles.has(userId))) {
		throw new ProblemException({
			status: 404,
			code: PERSON_NOT_FOUND,
			detail: "A person of the batch is not in the caller's organization.",
		});
	}
	if (people.some(({ userId }) => roles.get(userId) === "admin")) {
		throw new ProblemException({
			status: 409,
			code: PERSON_IS_ADMIN,
			detail:
				"A person of the batch is an admin of the organization and already reaches every project.",
		});
	}
}

function pairKey({
	projectId,
	userId,
}: {
	projectId: string;
	userId: string;
}): string {
	return `${projectId}:${userId}`;
}
