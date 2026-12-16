import {
	fileContentTypes,
	filePurposes,
	MAX_FILE_BYTES,
} from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	check,
	index,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	unique,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";
import { project } from "../projects/project.entity";

export const fileStates = ["pending", "ready"] as const;

export const filePurpose = pgEnum("file_purpose", filePurposes);
export const fileContentType = pgEnum("file_content_type", fileContentTypes);
export const fileState = pgEnum("file_state", fileStates);

export const storedFile = pgTable(
	"stored_file",
	{
		id: uuid().primaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		purpose: filePurpose().notNull(),
		storageKey: text().notNull().unique("stored_file_storage_key_unique"),
		contentType: fileContentType().notNull(),
		size: integer().notNull(),
		width: integer(),
		height: integer(),
		state: fileState().notNull().default("pending"),
		uploadedBy: text().references(() => user.id, { onDelete: "set null" }),
		linkIssuedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
		uploadedAt: timestamp({ withTimezone: true }),
	},
	(table) => [
		unique("stored_file_id_project_id_unique").on(table.id, table.projectId),
		index("stored_file_pending_idx")
			.on(table.projectId, table.linkIssuedAt)
			.where(sql`${table.state} = 'pending'`),
		check(
			"stored_file_size",
			sql`${table.size} between 1 and ${sql.raw(String(MAX_FILE_BYTES))}`,
		),
		check(
			"stored_file_dimensions_positive",
			sql`${table.width} > 0 and ${table.height} > 0`,
		),
		check(
			"stored_file_ready_is_measured",
			sql`case when ${table.state} = 'ready' then ${table.width} is not null and ${table.height} is not null and ${table.uploadedAt} is not null else ${table.width} is null and ${table.height} is null and ${table.uploadedAt} is null end`,
		),
	],
);
