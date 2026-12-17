import { PLAN_NAME_MAX_LENGTH } from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	check,
	foreignKey,
	index,
	integer,
	pgTable,
	text,
	timestamp,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";
import { uuidV7PrimaryKey } from "../db/columns";
import { discipline } from "../disciplines/discipline.entity";
import { storedFile } from "../files/stored-file.entity";
import { project } from "../projects/project.entity";
import { location } from "../structure/location.entity";

export const plan = pgTable(
	"plan",
	{
		id: uuidV7PrimaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		locationId: uuid().notNull(),
		disciplineId: uuid().notNull(),
		fileId: uuid().notNull(),
		width: integer().notNull(),
		height: integer().notNull(),
		name: text().notNull(),
		uploadedBy: text().references(() => user.id, { onDelete: "set null" }),
		uploadedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
		supersededAt: timestamp({ withTimezone: true }),
	},
	(table) => [
		unique("plan_id_location_id_unique").on(table.id, table.locationId),
		foreignKey({
			name: "plan_location_fk",
			columns: [table.locationId, table.projectId],
			foreignColumns: [location.id, location.projectId],
		}),
		foreignKey({
			name: "plan_discipline_fk",
			columns: [table.disciplineId, table.projectId],
			foreignColumns: [discipline.id, discipline.projectId],
		}),
		foreignKey({
			name: "plan_file_fk",
			columns: [table.fileId, table.projectId],
			foreignColumns: [storedFile.id, storedFile.projectId],
		}),
		uniqueIndex("plan_current_unique")
			.on(table.locationId, table.disciplineId)
			.where(sql`${table.supersededAt} is null`),
		index("plan_location_id_idx").on(table.locationId),
		index("plan_file_id_idx").on(table.fileId),
		check(
			"plan_name_length",
			sql`char_length(btrim(${table.name})) between 1 and ${sql.raw(String(PLAN_NAME_MAX_LENGTH))}`,
		),
		check(
			"plan_dimensions_positive",
			sql`${table.width} > 0 and ${table.height} > 0`,
		),
	],
);
