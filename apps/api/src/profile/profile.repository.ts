import { TransactionHost } from "@nestjs-cls/transactional";
import { Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { user } from "../auth/auth.entity";
import { DatabaseAdapter } from "../db/database.module";

@Injectable()
export class ProfileRepository {
	constructor(private readonly txHost: TransactionHost<DatabaseAdapter>) {}

	async imageOf(userId: string): Promise<string | null> {
		const found = await this.txHost.tx.query.user.findFirst({
			columns: { image: true },
			where: eq(user.id, userId),
		});
		return found?.image ?? null;
	}
}
