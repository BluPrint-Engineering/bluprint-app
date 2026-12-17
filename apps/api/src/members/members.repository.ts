import { TransactionHost } from "@nestjs-cls/transactional";
import type { DefaultRole } from "@bluprint/shared";
import { Injectable } from "@nestjs/common";
import { and, asc, eq, inArray } from "drizzle-orm";
import { DatabaseAdapter } from "../db/database.module";
import { member } from "./member.entity";

export type LockedMember = { userId: string; role: DefaultRole };

@Injectable()
export class MembersRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async insert(values: {
		organizationId: string;
		userId: string;
		role: "admin";
	}): Promise<void> {
		await this.txHost.tx.insert(member).values(values);
	}

	async findByUser(
		userId: string,
	): Promise<{ organizationId: string; role: DefaultRole } | undefined> {
		return this.txHost.tx.query.member.findFirst({
			columns: { organizationId: true, role: true },
			where: eq(member.userId, userId),
		});
	}

	// Postgres deadlocks two transactions that lock the same rows in different orders; id order rules that out

	lockInOrganization(
		organizationId: string,
		userIds: string[],
	): Promise<LockedMember[]> {
		return this.txHost.tx
			.select({ userId: member.userId, role: member.role })
			.from(member)
			.where(
				and(
					eq(member.organizationId, organizationId),
					inArray(member.userId, userIds),
				),
			)
			.orderBy(asc(member.id))
			.for("update");
	}

	async lockAdmins(organizationId: string): Promise<string[]> {
		const rows = await this.txHost.tx
			.select({ userId: member.userId })
			.from(member)
			.where(
				and(
					eq(member.organizationId, organizationId),
					eq(member.role, "admin"),
				),
			)
			.orderBy(asc(member.id))
			.for("update");
		return rows.map((row) => row.userId);
	}

	async setRole(userId: string, role: DefaultRole): Promise<void> {
		await this.txHost.tx
			.update(member)
			.set({ role })
			.where(eq(member.userId, userId));
	}

	async delete(userId: string): Promise<void> {
		await this.txHost.tx.delete(member).where(eq(member.userId, userId));
	}
}
