import type { Invitation } from "@bluprint/shared";
import type { InvitationProjectRow } from "./invitation-projects.repository";
import type { InvitationRow } from "./invitations.repository";

export function groupByInvitation(
	rows: InvitationProjectRow[],
): Map<string, InvitationProjectRow[]> {
	const grouped = new Map<string, InvitationProjectRow[]>();
	for (const row of rows) {
		grouped.set(row.invitationId, [
			...(grouped.get(row.invitationId) ?? []),
			row,
		]);
	}
	return grouped;
}

export function toInvitationView(
	row: InvitationRow,
	projects: InvitationProjectRow[],
	canManage: boolean,
): Invitation {
	return {
		id: row.id,
		email: row.email,
		role: row.role,
		status: row.status === "cancelled" ? "cancelled" : "pending",
		projects: projects
			.filter(({ cancelledAt }) => cancelledAt === null)
			.map(({ projectId, name, role }) => ({ projectId, name, role })),
		expiresAt: row.expiresAt.toISOString(),
		sent: row.sentAt !== null,
		canManage,
	};
}
