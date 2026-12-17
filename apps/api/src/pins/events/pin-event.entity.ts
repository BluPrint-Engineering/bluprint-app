import {
	PIN_COMMENT_MAX_LENGTH,
	pinEventTypes,
	type PinEventType,
} from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	check,
	foreignKey,
	index,
	pgTable,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../../auth/auth.entity";
import { uuidV7PrimaryKey } from "../../db/columns";
import { project } from "../../projects/project.entity";
import { pin } from "../pin.entity";

export const pinEvent = pgTable(
	"pin_event",
	{
		id: uuidV7PrimaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		pinId: uuid().notNull(),
		type: text().$type<PinEventType>().notNull(),
		authorId: text().references(() => user.id, { onDelete: "set null" }),
		occurredAt: timestamp({ withTimezone: true }).notNull(),
		text: text(),
	},
	(table) => [
		foreignKey({
			name: "pin_event_pin_project_fk",
			columns: [table.pinId, table.projectId],
			foreignColumns: [pin.id, pin.projectId],
		}).onDelete("cascade"),
		index("pin_event_pin_idx").on(
			table.projectId,
			table.pinId,
			table.occurredAt,
		),
		check(
			"pin_event_type",
			sql`${table.type} in (${sql.raw(pinEventTypes.map((type) => `'${type}'`).join(", "))})`,
		),
		check(
			"pin_event_text",
			sql`(${table.type} = 'comment' and ${table.text} is not null and char_length(${table.text}) between 1 and ${sql.raw(String(PIN_COMMENT_MAX_LENGTH))}) or (${table.type} <> 'comment' and ${table.text} is null)`,
		),
	],
);
