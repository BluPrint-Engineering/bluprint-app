import { PIN_PHOTO_LIMIT } from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	check,
	foreignKey,
	index,
	integer,
	pgTable,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { storedFile } from "../files/stored-file.entity";
import { project } from "../projects/project.entity";
import { pin } from "./pin.entity";

export const pinPhoto = pgTable(
	"pin_photo",
	{
		id: uuid().primaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		pinId: uuid().notNull(),
		fileId: uuid().notNull(),
		thumbnailId: uuid().notNull(),
		position: integer().notNull(),
	},
	(table) => [
		unique("pin_photo_position_unique").on(table.pinId, table.position),
		foreignKey({
			name: "pin_photo_pin_project_fk",
			columns: [table.pinId, table.projectId],
			foreignColumns: [pin.id, pin.projectId],
		}).onDelete("cascade"),
		foreignKey({
			name: "pin_photo_file_project_fk",
			columns: [table.fileId, table.projectId],
			foreignColumns: [storedFile.id, storedFile.projectId],
		}),
		foreignKey({
			name: "pin_photo_thumbnail_project_fk",
			columns: [table.thumbnailId, table.projectId],
			foreignColumns: [storedFile.id, storedFile.projectId],
		}),
		index("pin_photo_file_id_idx").on(table.fileId),
		index("pin_photo_thumbnail_id_idx").on(table.thumbnailId),
		check(
			"pin_photo_position_range",
			sql`${table.position} >= 0 and ${table.position} < ${sql.raw(String(PIN_PHOTO_LIMIT))}`,
		),
	],
);
