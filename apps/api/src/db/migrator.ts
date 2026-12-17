import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { connectWithRetry } from "./connect-with-retry";

/** Resolves to apps/api/drizzle from both src/db and dist/db. */
export const migrationsFolder = join(__dirname, "../../drizzle");

export interface MigrationConnectOptions {
	connectionTimeoutMs?: number;
	retryDelaysMs?: readonly number[];
	log?: (line: string) => void;
}

const releaseConnect = {
	connectionTimeoutMs: 15_000,
	retryDelaysMs: [2_000, 4_000, 8_000, 16_000],
	log: (line: string) => console.warn(line),
} satisfies Required<MigrationConnectOptions>;

export async function applyMigrations(
	databaseUrl: string,
	options: MigrationConnectOptions = {},
): Promise<void> {
	const { connectionTimeoutMs, retryDelaysMs, log } = {
		...releaseConnect,
		...options,
	};
	const pool = new Pool({
		connectionString: databaseUrl,
		connectionTimeoutMillis: connectionTimeoutMs,
	});
	try {
		const client = await connectWithRetry(pool, { retryDelaysMs, log });
		client.release();
		await migrate(drizzle({ client: pool }), {
			migrationsFolder,
		});
	} finally {
		await pool.end();
	}
}
