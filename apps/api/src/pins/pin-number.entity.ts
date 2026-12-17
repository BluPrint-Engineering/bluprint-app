import { sql } from "drizzle-orm";
import { check, integer, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { project } from "../projects/project.entity";

export const pinNumber = pgTable(
	"pin_number",
	{
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		locationId: uuid().notNull(),
		lastNumber: integer().notNull(),
	},
	(table) => [
		primaryKey({
			name: "pin_number_pk",
			columns: [table.projectId, table.locationId],
		}),
		check("pin_last_number_positive", sql`${table.lastNumber} > 0`),
	],
);
