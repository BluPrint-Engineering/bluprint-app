import {
	type CreateInvitations,
	type DefaultRole,
	defaultRoles,
	type EffectiveRole,
	type InvitationOutcome,
	PROJECT_DELIVERED,
	PROJECT_NOT_FOUND,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import type { InvitationCaller } from "./invitation-access";
import { InvitationContextRepository } from "./invitation-context.repository";
import type { InvitationMailData } from "./email/invitation-mail";
import { InvitationProjectsRepository } from "./invitation-projects.repository";
import { InvitationSender } from "./email/invitation-sender";
import { generateInvitationToken } from "./invitation-token";
import {
	type InvitationRow,
	InvitationsRepository,
} from "./invitations.repository";

type Requested = CreateInvitations["invitations"][number];

export interface WrittenEntry {
	email: string;
	outcome: InvitationOutcome;
	mail: InvitationMailData | null;
}

interface Upserted {
	row: InvitationRow;
	outcome: InvitationOutcome;
	token: string;
}

function highest(a: DefaultRole, b: DefaultRole): DefaultRole {
	return defaultRoles.indexOf(a) <= defaultRoles.indexOf(b) ? a : b;
}

function authorizeRoles(
	caller: InvitationCaller,
	{ invitations, projectIds }: CreateInvitations,
): void {
	if (caller.isAdmin) return;
	if (
		projectIds.length === 0 ||
		invitations.some(({ role }) => role !== "assistant")
	) {
		throw new ForbiddenException();
	}
}

@Injectable()
export class InvitationBatchWriter {
	constructor(
		private readonly invitations: InvitationsRepository,
		private readonly projects: InvitationProjectsRepository,
		private readonly context: InvitationContextRepository,
		private readonly sender: InvitationSender,
	) {}

	@Transactional()
	async write(
		caller: InvitationCaller,
		request: CreateInvitations,
	): Promise<WrittenEntry[]> {
		authorizeRoles(caller, request);
		await this.checkProjects(caller, request.projectIds);
		const members = await this.context.memberEmails(
			caller.organizationId,
			request.invitations.map(({ email }) => email),
		);

		const upserted = new Map<string, Upserted>();
		const byEmail = [...request.invitations].sort((a, b) =>
			a.email < b.email ? -1 : 1,
		);
		for (const item of byEmail) {
			if (members.has(item.email)) continue;
			upserted.set(
				item.email,
				await this.upsert(caller, item, request.projectIds),
			);
		}

		const ordered = request.invitations.flatMap(
			({ email }) => upserted.get(email) ?? [],
		);
		const mails = new Map(
			(await this.sender.prepare(ordered)).map((mail) => [mail.to, mail]),
		);
		return request.invitations.map(({ email }) => ({
			email,
			outcome: upserted.get(email)?.outcome ?? "already_member",
			mail: mails.get(email) ?? null,
		}));
	}

	private async checkProjects(
		caller: InvitationCaller,
		projectIds: string[],
	): Promise<void> {
		const found = new Map(
			(
				await this.context.lockProjects(
					caller.organizationId,
					caller.userId,
					projectIds,
				)
			).map((project) => [project.id, project]),
		);
		const visible = (id: string) => {
			const project = found.get(id);
			return project && (caller.isAdmin || project.callerRole !== null);
		};

		const invisible = projectIds.find((id) => !visible(id));
		if (invisible) {
			throw new ProblemException({
				status: 404,
				code: PROJECT_NOT_FOUND,
				detail: "A project of the request does not exist or is not visible.",
				projectId: invisible,
			});
		}
		if (
			!caller.isAdmin &&
			projectIds.some((id) => found.get(id)?.callerRole !== "manager")
		) {
			throw new ForbiddenException();
		}
		const delivered = projectIds.find(
			(id) => found.get(id)?.status === "delivered",
		);
		if (delivered) {
			throw new ProblemException({
				status: 409,
				code: PROJECT_DELIVERED,
				detail:
					"A project of the request was delivered, so its team can no longer change.",
				projectId: delivered,
			});
		}
	}

	private async upsert(
		caller: InvitationCaller,
		{ email, role }: Requested,
		projectIds: string[],
	): Promise<Upserted> {
		const { token, tokenHash } = generateInvitationToken();
		const general = caller.isAdmin && projectIds.length === 0;

		const existing = await this.invitations.lockPending(
			caller.organizationId,
			email,
		);
		if (!existing) {
			const created = await this.invitations.insertPending({
				organizationId: caller.organizationId,
				email,
				role,
				standalone: general || role === "admin",
				invitedBy: caller.userId,
				tokenHash,
			});
			if (created) {
				if (role !== "admin") {
					await this.projects.insert(
						created.id,
						projectIds.map((projectId) => ({
							projectId,
							role,
							invitedBy: caller.userId,
						})),
					);
				}
				return { row: created, outcome: "invited", token };
			}
		}

		const target =
			existing ??
			(await this.invitations.lockPending(caller.organizationId, email))!;
		const merged = highest(target.role, role);
		if (role === "admin" || merged === "admin") {
			await this.projects.deleteAll(target.id);
		} else {
			await this.mergeProjects(caller, target.id, role, projectIds);
		}
		const row = await this.invitations.startNewSend(target.id, {
			role: merged,
			standalone: target.standalone || general || merged === "admin",
			invitedBy: caller.userId,
			tokenHash,
		});
		return { row, outcome: "merged", token };
	}

	private async mergeProjects(
		caller: InvitationCaller,
		invitationId: string,
		role: EffectiveRole,
		projectIds: string[],
	): Promise<void> {
		const rows = new Map(
			(await this.projects.rowsOf(invitationId)).map((row) => [
				row.projectId,
				row,
			]),
		);
		const fresh = projectIds.filter((id) => !rows.has(id));
		const reassigned = projectIds.filter((id) => {
			const row = rows.get(id);
			return row !== undefined && (row.cancelledAt !== null || caller.isAdmin);
		});

		await this.projects.insert(
			invitationId,
			fresh.map((projectId) => ({ projectId, role, invitedBy: caller.userId })),
		);
		await this.projects.reassign(invitationId, reassigned, {
			role,
			invitedBy: caller.userId,
		});
	}
}
