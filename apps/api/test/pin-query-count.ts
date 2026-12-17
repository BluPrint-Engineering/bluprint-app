import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool, QueryConfig, QueryResult, QueryResultRow } from "pg";
import type * as schema from "../src/db/schema";

type CountedDatabase = NodePgDatabase<typeof schema> & { $client: Pool };

function queryText(query: unknown): string {
	if (typeof query === "string") return query;
	if (query !== null && typeof query === "object" && "text" in query) {
		const { text } = query;
		if (typeof text === "string") return text;
	}
	return "";
}

export async function pinQueriesDuring<T>(
	db: NodePgDatabase<typeof schema>,
	run: () => Promise<T>,
): Promise<{ result: T; queries: string[] }> {
	const pool = (db as CountedDatabase).$client;
	const queries: string[] = [];
	const original = pool.query.bind(pool);
	const wrapped = async (
		queryTextOrConfig: string | QueryConfig,
		values?: unknown[],
	): Promise<QueryResult<QueryResultRow>> => {
		const text = queryText(queryTextOrConfig);
		if (text.includes('"pin"')) queries.push(text);
		if (values === undefined) {
			const result: QueryResult<QueryResultRow> =
				await original(queryTextOrConfig);
			return result;
		}
		const result: QueryResult<QueryResultRow> = await original(
			queryTextOrConfig,
			values,
		);
		return result;
	};
	pool.query = wrapped as Pool["query"];

	try {
		return { result: await run(), queries };
	} finally {
		pool.query = original;
	}
}
