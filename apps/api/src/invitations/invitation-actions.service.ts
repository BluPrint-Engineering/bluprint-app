import {
	EMAIL_NOT_SENT,
	type Invitation,
	INVITATION_ALREADY_PENDING,
	INVITATION_NOT_CANCELLED,
	INVITATION_NOT_FOUND,
	INVITATION_NOT_PENDING,
	INVITATION_RESEND_TOO_SOON,
} from "@bluprint/shared";
import { Transactional } from "@nestjs-cls/transactional";
import { ForbiddenException, Injectable } from "@nestjs/common";
import { ProblemException } from "../common/problems/problem.exception";
import {
	canManage,
	InvitationAccess,
	type InvitationCaller,
	manageableRows,
} from "./invitation-access";
import type { InvitationMailData } from "./email/invitation-mail";
import {
	type InvitationProjectRow,
	InvitationProjectsRepository,
} from "./invitation-projects.repository";
import { InvitationSender } from "./email/invitation-sender";
import { generateInvitationToken } from "./invitation-token";
import { toInvitationView } from "./invitation-view";
import {
	type InvitationRow,
	InvitationsRepository,
	type LockedInvitation,
} from "./invitations.repository";

const RESEND_INTERVAL_SECONDS = 60;

const notCancelled = () =>
	new ProblemException({
		status: 409,
		code: INVITATION_NOT_CANCELLED,
		detail: "Nothing on the invitation was cancelled by the caller.",
	});

const alreadyPending = () =>
	new ProblemException({
		status: 409,
		code: INVITATION_ALREADY_PENDING,
		detail: "Another invitation for the same e-mail is already pending.",
	});

function requirePending(row: InvitationRow): void {
	if (row.status !== "pending") {
		throw new ProblemException({
			status: 409,
			code: INVITATION_NOT_PENDING,
			detail: "The invitation was already accepted, declined or cancelled.",
		});
	}
}

function requireSendInterval(row: LockedInvitation): void {
	const wait = Math.ceil(RESEND_INTERVAL_SECONDS - row.secondsSinceSend);
	if (wait > 0) {
		throw new ProblemException({
			status: 429,
			code: INVITATION_RESEND_TOO_SOON,
			detail: "The invitation was sent less than a minute ago.",
			retryAfterSeconds: Math.min(wait, RESEND_INTERVAL_SECONDS),
		});
	}
}

@Injectable()
export class InvitationActionsService {
	constructor(
		private readonly access: InvitationAccess,
		private readonly invitations: InvitationsRepository,
		private readonly projects: InvitationProjectsRepository,
		private readonly sender: InvitationSender,
	) {}

	async resend(userId: string, id: string): Promise<Invitation> {
		const caller = await this.access.inviter(userId);
		const { row, rows, mail } = await this.startResend(caller, id);
		if ((await this.sender.send(mail)) !== "sent") {
			throw new ProblemException({
				status: 503,
				code: EMAIL_NOT_SENT,
				detail:
					"The e-mail did not go out. The new link is saved and the invitation shows as not sent.",
			});
		}

		return toInvitationView(
			{ ...row, sentAt: new Date() },
			rows,
			canManage(caller, rows),
		);
	}

	@Transactional()
	async cancel(userId: string, id: string): Promise<Invitation> {
		const caller = await this.access.inviter(userId);
		const { row, rows } = await this.lockManageable(caller, id);
		requirePending(row);

		if (caller.isAdmin) {
			const cancelled = await this.invitations.cancel(id, userId);
			return toInvitationView(cancelled, rows, true);
		}

		const mine = manageableRows(caller, rows).map(({ projectId }) => projectId);
		await this.projects.setCancelled(id, mine, true);
		const remaining = rows.filter(
			(r) => r.cancelledAt === null && !mine.includes(r.projectId),
		);
		const updated =
			remaining.length === 0 && !row.standalone
				? await this.invitations.cancel(id, userId)
				: row;

		return this.view(caller, updated);
	}

	@Transactional()
	async undoCancel(userId: string, id: string): Promise<Invitation> {
		const caller = await this.access.inviter(userId);
		const row = await this.lockFound(caller, id);
		const rows = await this.projects.rowsOf(id);
		const mine = rows
			.filter(
				(r) =>
					r.cancelledAt !== null &&
					r.invitedBy === userId &&
					(caller.isAdmin || caller.managedProjectIds.has(r.projectId)),
			)
			.map(({ projectId }) => projectId);

		if (row.status === "pending") {
			if (mine.length === 0) throw notCancelled();
			await this.projects.setCancelled(id, mine, false);
			return this.view(caller, row);
		}
		if (row.status !== "cancelled" || row.cancelledBy !== userId) {
			throw notCancelled();
		}
		const keepsProject =
			mine.length > 0 || rows.some((r) => r.cancelledAt === null);
		if (!keepsProject && !row.standalone) throw notCancelled();

		if (await this.invitations.otherPendingExists(row)) throw alreadyPending();
		await this.projects.setCancelled(id, mine, false);
		const reopened = await this.invitations.reopen(id);
		if (!reopened) throw alreadyPending();
		return this.view(caller, reopened);
	}

	@Transactional()
	private async startResend(
		caller: InvitationCaller,
		id: string,
	): Promise<{
		row: InvitationRow;
		rows: InvitationProjectRow[];
		mail: InvitationMailData;
	}> {
		const { row, rows } = await this.lockManageable(caller, id);
		requirePending(row);
		requireSendInterval(row);

		const { token, tokenHash } = generateInvitationToken();
		const updated = await this.invitations.startNewSend(id, { tokenHash });
		const [mail] = await this.sender.prepare([{ row: updated, token }]);

		return { row: updated, rows, mail: mail! };
	}

	private async lockFound(
		caller: InvitationCaller,
		id: string,
	): Promise<LockedInvitation> {
		const row = await this.invitations.lockInOrganization(
			id,
			caller.organizationId,
		);
		if (!row) {
			throw new ProblemException({
				status: 404,
				code: INVITATION_NOT_FOUND,
				detail:
					"The invitation does not exist or belongs to another organization.",
			});
		}
		return row;
	}

	private async lockManageable(caller: InvitationCaller, id: string) {
		const row = await this.lockFound(caller, id);
		const rows = await this.projects.rowsOf(id);
		if (!canManage(caller, rows)) throw new ForbiddenException();

		return { row, rows };
	}

	private async view(
		caller: InvitationCaller,
		row: InvitationRow,
	): Promise<Invitation> {
		const rows = await this.projects.rowsOf(row.id);
		return toInvitationView(row, rows, canManage(caller, rows));
	}
}
