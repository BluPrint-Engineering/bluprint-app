import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { user, verification } from "../auth/auth.entity";
import { DatabaseAdapter } from "../db/database.module";

@Injectable()
export class AccountDeletionRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async isPlatformAdmin(userId: string): Promise<boolean | undefined> {
		const found = await this.txHost.tx.query.user.findFirst({
			columns: { isPlatformAdmin: true },
			where: eq(user.id, userId),
		});
		return found?.isPlatformAdmin;
	}

	// the pending password-reset links keep the account id as their value
	async deleteVerifications(userId: string): Promise<void> {
		await this.txHost.tx
			.delete(verification)
			.where(eq(verification.value, userId));
	}

	async deleteUser(userId: string): Promise<void> {
		await this.txHost.tx.delete(user).where(eq(user.id, userId));
	}
}
