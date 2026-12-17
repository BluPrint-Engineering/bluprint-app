import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import { MembersRepository } from "../members/members.repository";
import { InvitationContextRepository } from "./invitation-context.repository";
import type { InvitationProjectRow } from "./invitation-projects.repository";

export interface InvitationCaller {
	userId: string;
	organizationId: string;
	isAdmin: boolean;
	managedProjectIds: ReadonlySet<string>;
}

export function manageableRows(
	caller: InvitationCaller,
	rows: InvitationProjectRow[],
): InvitationProjectRow[] {
	return rows.filter(
		(row) =>
			row.cancelledAt === null &&
			row.invitedBy === caller.userId &&
			caller.managedProjectIds.has(row.projectId),
	);
}

export function canManage(
	caller: InvitationCaller,
	rows: InvitationProjectRow[],
): boolean {
	return caller.isAdmin || manageableRows(caller, rows).length > 0;
}

@Injectable()
export class InvitationAccess {
	constructor(
		private readonly members: MembersRepository,
		private readonly context: InvitationContextRepository,
	) {}

	async caller(userId: string): Promise<InvitationCaller> {
		const membership = await this.members.findByUser(userId);
		if (!membership) {
			throw new ProblemException({
				status: 404,
				code: "ORGANIZATION_NOT_FOUND",
				detail: "The caller is a member of no organization.",
			});
		}
		const isAdmin = membership.role === "admin";

		return {
			userId,
			organizationId: membership.organizationId,
			isAdmin,
			managedProjectIds: new Set(
				isAdmin ? [] : await this.context.managedActiveProjectIds(userId),
			),
		};
	}

	async inviter(userId: string): Promise<InvitationCaller> {
		const caller = await this.caller(userId);
		if (!caller.isAdmin && caller.managedProjectIds.size === 0) {
			throw new ForbiddenException();
		}

		return caller;
	}
}
