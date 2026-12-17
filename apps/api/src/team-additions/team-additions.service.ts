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
import { MembersRepository } from "../members/members.repository";
import { TeamAdditionsRepository } from "./team-additions.repository";

type Caller = {
	kind: "admin" | "manager";
	userId: string;
	organizationId: string;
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
		const caller = await this.callerOf(userId);

		return {
			projects: await this.additions.listInProgress(
				caller.organizationId,
				caller.kind === "admin" ? undefined : caller.userId,
			),
		};
	}

	@Transactional()
	async add(
		userId: string,
		{ people, projectIds }: TeamAddition,
	): Promise<TeamAdditionResults> {
		const caller = await this.callerOf(userId);
		if (caller.kind === "manager" && people.some((p) => p.role === "manager")) {
			throw new ForbiddenException();
		}
		await this.requireProjects(caller, projectIds);
		await this.requirePeople(
			caller.organizationId,
			people.map((person) => person.userId),
		);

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

	private async callerOf(userId: string): Promise<Caller> {
		const membership = await this.members.findByUser(userId);
		if (!membership) {
			throw new ProblemException({
				status: 404,
				code: "ORGANIZATION_NOT_FOUND",
				detail: "The caller is a member of no organization.",
			});
		}
		const { organizationId } = membership;
		if (membership.role === "admin") {
			return { kind: "admin", userId, organizationId };
		}
		if (!(await this.additions.managesAnyInProgress(organizationId, userId))) {
			throw new ForbiddenException();
		}

		return { kind: "manager", userId, organizationId };
	}

	private async requireProjects(
		caller: Caller,
		projectIds: string[],
	): Promise<void> {
		const locked = await this.additions.lockProjects(
			caller.organizationId,
			caller.userId,
			projectIds,
		);
		const visible = locked.filter(
			({ callerRole }) => caller.kind === "admin" || callerRole !== null,
		);
		if (visible.length < projectIds.length) {
			throw new ProblemException({
				status: 404,
				code: PROJECT_NOT_FOUND,
				detail:
					"A project of the batch does not exist or is not visible to the caller.",
			});
		}
		if (
			caller.kind === "manager" &&
			visible.some(({ callerRole }) => callerRole !== "manager")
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

	private async requirePeople(
		organizationId: string,
		userIds: string[],
	): Promise<void> {
		const locked = await this.members.lockInOrganization(
			organizationId,
			userIds,
		);
		if (locked.length < userIds.length) {
			throw new ProblemException({
				status: 404,
				code: PERSON_NOT_FOUND,
				detail: "A person of the batch is not in the caller's organization.",
			});
		}
		if (locked.some(({ role }) => role === "admin")) {
			throw new ProblemException({
				status: 409,
				code: PERSON_IS_ADMIN,
				detail:
					"A person of the batch is an admin of the organization and already reaches every project.",
			});
		}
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
