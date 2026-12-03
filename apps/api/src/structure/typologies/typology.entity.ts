import type { TypologyLocationType } from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	pgTable,
	text,
	unique,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { createdAt, uuidV7PrimaryKey } from "../../db/columns";
import { comparableNameSql } from "../../db/comparable-name";
import { project } from "../../projects/project.entity";
import { locationType } from "../location-type.enum";

export const typology = pgTable(
	"typology",
	{
		id: uuidV7PrimaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		name: text().notNull(),
		locationType: locationType().$type<TypologyLocationType>().notNull(),
		version: integer().notNull().default(1),
		createdAt: createdAt(),
	},
	(table) => [
		unique("typology_id_project_id_location_type_unique").on(
			table.id,
			table.projectId,
			table.locationType,
		),
		check(
			"typology_location_type",
			sql`${table.locationType} in ('unit', 'common_area')`,
		),
		uniqueIndex("typology_name_unique").on(
			table.projectId,
			comparableNameSql(table.name),
		),
		check(
			"typology_name_length",
			sql`char_length(btrim(${table.name})) between 1 and 60`,
		),
	],
);

export const typologyRoom = pgTable(
	"typology_room",
	{
		id: uuidV7PrimaryKey(),
		typologyId: uuid()
			.notNull()
			.references(() => typology.id, { onDelete: "cascade" }),
		name: text().notNull(),
		position: integer().notNull(),
	},
	(table) => [
		index("typology_room_typology_id_idx").on(table.typologyId),
		uniqueIndex("typology_room_name_unique").on(
			table.typologyId,
			comparableNameSql(table.name),
		),
		check(
			"typology_room_name_length",
			sql`char_length(btrim(${table.name})) between 1 and 60`,
		),
		check("typology_room_position_non_negative", sql`${table.position} >= 0`),
	],
);
