import { PIN_TITLE_MAX_LENGTH, type PinStatus } from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	check,
	foreignKey,
	index,
	integer,
	numeric,
	pgTable,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";
import { contractor } from "../contractors/contractor.entity";
import { discipline } from "../disciplines/discipline.entity";
import { plan } from "../plans/plan.entity";
import { project } from "../projects/project.entity";
import { location } from "../structure/location.entity";
import { room } from "../structure/rooms/room.entity";

export const pin = pgTable(
	"pin",
	{
		id: uuid().primaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		planId: uuid().notNull(),
		locationId: uuid().notNull(),
		disciplineId: uuid().notNull(),
		roomId: uuid().references(() => room.id),
		contractorId: uuid(),
		number: integer().notNull(),
		x: numeric({ precision: 8, scale: 6, mode: "number" }).notNull(),
		y: numeric({ precision: 8, scale: 6, mode: "number" }).notNull(),
		title: text().notNull(),
		description: text(),
		status: text().$type<PinStatus>().notNull().default("pending"),
		createdBy: text().references(() => user.id, { onDelete: "set null" }),
		completedBy: text().references(() => user.id, { onDelete: "set null" }),
		createdAt: timestamp({ withTimezone: true }).notNull(),
		updatedAt: timestamp({ withTimezone: true }).notNull(),
		completedAt: timestamp({ withTimezone: true }),
	},
	(table) => [
		unique("pin_id_project_id_unique").on(table.id, table.projectId),
		unique("pin_location_number_unique").on(table.locationId, table.number),
		foreignKey({
			name: "pin_plan_location_fk",
			columns: [table.planId, table.locationId],
			foreignColumns: [plan.id, plan.locationId],
		}),
		foreignKey({
			name: "pin_location_project_fk",
			columns: [table.locationId, table.projectId],
			foreignColumns: [location.id, location.projectId],
		}),
		foreignKey({
			name: "pin_discipline_project_fk",
			columns: [table.disciplineId, table.projectId],
			foreignColumns: [discipline.id, discipline.projectId],
		}),
		foreignKey({
			name: "pin_contractor_project_fk",
			columns: [table.contractorId, table.projectId],
			foreignColumns: [contractor.id, contractor.projectId],
		}),
		index("pin_project_plan_idx").on(table.projectId, table.planId),
		index("pin_room_id_idx").on(table.roomId),
		check(
			"pin_coordinates_normalized",
			sql`${table.x} between 0 and 1 and ${table.y} between 0 and 1`,
		),
		check(
			"pin_title_length",
			sql`char_length(btrim(${table.title})) between 1 and ${sql.raw(String(PIN_TITLE_MAX_LENGTH))}`,
		),
		check("pin_number_positive", sql`${table.number} > 0`),
		check(
			"pin_completion",
			sql`(${table.status} = 'pending' and ${table.completedAt} is null and ${table.completedBy} is null) or (${table.status} = 'completed' and ${table.completedAt} is not null)`,
		),
	],
);
