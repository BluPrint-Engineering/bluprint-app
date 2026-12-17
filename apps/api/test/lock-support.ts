import { sql } from "drizzle-orm";
import { Database } from "../src/db/database.module";

export async function holderPid(
	db: Pick<Database, "execute">,
): Promise<number> {
	const { rows } = await db.execute<{ pid: number }>(
		sql`select pg_backend_pid() as pid`,
	);
	return rows[0]!.pid;
}

export async function untilBlockedBy(
	db: Database,
	holder: number,
	count: number,
): Promise<void> {
	const { rows } = await db.execute<{ blocked: number }>(
		sql`select count(*)::int as blocked from pg_stat_activity where ${holder} = any(pg_blocking_pids(pid))`,
	);
	if (rows[0]!.blocked >= count) return;
	return untilBlockedBy(db, holder, count);
}
