import { index, pgTable, timestamp, uuid } from "drizzle-orm/pg-core";
import { project } from "../projects/project.entity";
import { locationType } from "../structure/location-type.enum";

export const spentLocation = pgTable(
	"spent_location",
	{
		locationId: uuid().primaryKey(),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		parentId: uuid(),
		type: locationType().notNull(),
		contentAt: timestamp({ withTimezone: true }).notNull(),
	},
	(table) => [index("spent_location_project_id_idx").on(table.projectId)],
);
