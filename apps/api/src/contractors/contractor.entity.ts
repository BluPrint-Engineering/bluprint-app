import { sql } from "drizzle-orm";
import {
	check,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";
import { createdAt, uuidV7PrimaryKey } from "../db/columns";
import { comparableNameSql } from "../db/comparable-name";
import { project } from "../projects/project.entity";

export const contractor = pgTable(
	"contractor",
	{
		id: uuidV7PrimaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		name: text().notNull(),
		deactivatedBy: text().references(() => user.id, { onDelete: "set null" }),
		deactivatedAt: timestamp({ withTimezone: true }),
		createdAt: createdAt(),
	},
	(table) => [
		unique("contractor_id_project_id_unique").on(table.id, table.projectId),
		uniqueIndex("contractor_name_unique").on(
			table.projectId,
			comparableNameSql(table.name),
		),
		check(
			"contractor_name_length",
			sql`char_length(btrim(${table.name})) between 1 and 60`,
		),
		check(
			"contractor_deactivated_by_only_when_deactivated",
			sql`${table.deactivatedAt} is not null or ${table.deactivatedBy} is null`,
		),
	],
);
