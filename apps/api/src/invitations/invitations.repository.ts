import type { DefaultRole } from "@bluprint/shared";
import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { and, desc, eq, getTableColumns, isNull, ne, sql } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { invitationProject } from "./invitation-project.entity";
import { invitation } from "./invitation.entity";

export type InvitationRow = typeof invitation.$inferSelect;
export type LockedInvitation = InvitationRow & { secondsSinceSend: number };

export interface SendFields {
	role: DefaultRole;
	standalone: boolean;
	invitedBy: string;
	tokenHash: string;
}

const pending = eq(invitation.status, "pending");
const UNIQUE_VIOLATION = "23505";

function isUniqueViolation(error: unknown): boolean {
	const cause = error instanceof Error && error.cause ? error.cause : error;
	return (
		typeof cause === "object" &&
		cause !== null &&
		"code" in cause &&
		cause.code === UNIQUE_VIOLATION
	);
}
const sevenDaysFromNow = sql`now() + interval '7 days'`;

@Injectable()
export class InvitationsRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async lockPending(
		organizationId: string,
		email: string,
	): Promise<InvitationRow | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(invitation)
			.where(
				and(
					eq(invitation.organizationId, organizationId),
					eq(invitation.email, email),
					pending,
				),
			)
			.for("update");

		return found;
	}

	async insertPending(
		values: SendFields & { organizationId: string; email: string },
	): Promise<InvitationRow | undefined> {
		const [created] = await this.txHost.tx
			.insert(invitation)
			.values({
				...values,
				status: "pending",
				expiresAt: sevenDaysFromNow,
				sendCount: 1,
				sendStartedAt: sql`now()`,
			})
			.onConflictDoNothing({
				target: [invitation.organizationId, invitation.email],
				where: sql`status = 'pending'`,
			})
			.returning();

		return created;
	}

	async startNewSend(
		id: string,
		fields: Partial<SendFields> & { tokenHash: string },
	): Promise<InvitationRow> {
		const [updated] = await this.txHost.tx
			.update(invitation)
			.set({
				...fields,
				expiresAt: sevenDaysFromNow,
				sendCount: sql`${invitation.sendCount} + 1`,
				sendStartedAt: sql`now()`,
				sentAt: null,
			})
			.where(eq(invitation.id, id))
			.returning();

		return updated!;
	}

	async lockInOrganization(
		id: string,
		organizationId: string,
	): Promise<LockedInvitation | undefined> {
		const [found] = await this.txHost.tx
			.select()
			.from(invitation)
			.where(
				and(
					eq(invitation.id, id),
					eq(invitation.organizationId, organizationId),
				),
			)
			.for("update");
		if (!found) return undefined;

		const { rows } = await this.txHost.tx.execute<{ seconds: number }>(
			sql`select extract(epoch from clock_timestamp() - ${found.sendStartedAt}::timestamptz)::float8 as seconds`,
		);

		return { ...found, secondsSinceSend: rows[0]!.seconds };
	}

	async cancel(id: string, cancelledBy: string): Promise<InvitationRow> {
		const [updated] = await this.txHost.tx
			.update(invitation)
			.set({ status: "cancelled", cancelledBy })
			.where(eq(invitation.id, id))
			.returning();

		return updated!;
	}

	async reopen(id: string): Promise<InvitationRow | undefined> {
		try {
			const [updated] = await this.txHost.tx
				.update(invitation)
				.set({ status: "pending", cancelledBy: null })
				.where(eq(invitation.id, id))
				.returning();
			return updated;
		} catch (error) {
			if (isUniqueViolation(error)) return undefined;
			throw error;
		}
	}

	async otherPendingExists(row: InvitationRow): Promise<boolean> {
		const [found] = await this.txHost.tx
			.select({ id: invitation.id })
			.from(invitation)
			.where(
				and(
					eq(invitation.organizationId, row.organizationId),
					eq(invitation.email, row.email),
					ne(invitation.id, row.id),
					pending,
				),
			);

		return found !== undefined;
	}

	async markSent(id: string, sendCount: number): Promise<void> {
		await this.txHost.tx
			.update(invitation)
			.set({ sentAt: sql`now()` })
			.where(and(eq(invitation.id, id), eq(invitation.sendCount, sendCount)));
	}

	listPending(organizationId: string): Promise<InvitationRow[]> {
		return this.txHost.tx
			.select()
			.from(invitation)
			.where(and(eq(invitation.organizationId, organizationId), pending))
			.orderBy(desc(invitation.createdAt), desc(invitation.id));
	}

	listPendingOnProject(projectId: string): Promise<InvitationRow[]> {
		return this.txHost.tx
			.select(getTableColumns(invitation))
			.from(invitation)
			.innerJoin(
				invitationProject,
				and(
					eq(invitationProject.invitationId, invitation.id),
					eq(invitationProject.projectId, projectId),
					isNull(invitationProject.cancelledAt),
				),
			)
			.where(pending)
			.orderBy(desc(invitation.createdAt), desc(invitation.id));
	}
}
