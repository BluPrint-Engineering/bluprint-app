import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { user } from "../../auth/auth.entity";
import type { Database } from "../database.module";
import { migrationsFolder } from "../migrator";

export function assertSameMigration(
	host: string,
	appliedAt: number | undefined,
	checkoutAt: number,
): void {
	if (appliedAt === checkoutAt) return;
	const reason =
		appliedAt === undefined
			? "the database has no applied migration"
			: appliedAt < checkoutAt
				? "the database is behind this checkout"
				: "the database is ahead of this checkout";
	throw new Error(
		`Refusing to seed "${host}": ${reason}. Seed from the commit that is deployed there, after its migrations ran.`,
	);
}

export function assertOnlyTestAccounts(host: string, emails: string[]): void {
	const others = emails.filter((email) => !email.endsWith(".test")).length;
	if (others === 0) return;
	throw new Error(
		`Refusing to seed "${host}": ${others} account(s) have an e-mail that does not end in .test, and seeding deletes every account.`,
	);
}

async function lastAppliedMigration(
	db: Pick<Database, "execute">,
): Promise<number | undefined> {
	const table = await db.execute<{ present: boolean }>(
		sql`select to_regclass('drizzle.__drizzle_migrations') is not null as present`,
	);
	if (!table.rows[0]?.present) return undefined;
	const applied = await db.execute<{ at: string | null }>(
		sql`select max(created_at) as at from drizzle.__drizzle_migrations`,
	);
	const at = applied.rows[0]?.at;
	return at == null ? undefined : Number(at);
}

export async function assertSafeToWipe(
	db: Pick<Database, "execute" | "select">,
	host: string,
): Promise<void> {
	const checkout = readMigrationFiles({ migrationsFolder }).at(-1)!;
	assertSameMigration(
		host,
		await lastAppliedMigration(db),
		checkout.folderMillis,
	);
	const accounts = await db.select({ email: user.email }).from(user);
	assertOnlyTestAccounts(
		host,
		accounts.map((account) => account.email),
	);
}
