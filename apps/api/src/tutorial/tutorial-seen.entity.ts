import { pgTable, primaryKey, text, timestamp } from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";

export const tutorialSeen = pgTable(
	"tutorial_seen",
	{
		userId: text()
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		chapter: text().notNull(),
		seenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
	},
	(table) => [primaryKey({ columns: [table.userId, table.chapter] })],
);
