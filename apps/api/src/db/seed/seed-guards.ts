import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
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
	db: Pick<Database, "execute">,
	host: string,
): Promise<void> {
	const checkout = readMigrationFiles({ migrationsFolder }).at(-1)!;
	assertSameMigration(
		host,
		await lastAppliedMigration(db),
		checkout.folderMillis,
	);
}
