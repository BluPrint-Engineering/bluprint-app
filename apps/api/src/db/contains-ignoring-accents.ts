import { type SQL, type SQLWrapper, sql } from "drizzle-orm";

/** ilike reads `%`, `_` and `\` as wildcards or escapes, so `text` is escaped to match itself. */
export function containsIgnoringAccents(column: SQLWrapper, text: string): SQL {
	const pattern = `%${text.replace(/[\\%_]/g, "\\$&")}%`;
	return sql`unaccent(${column}) ilike unaccent(${pattern})`;
}
