import { invitationStatuses } from "@bluprint/shared";
import { sql } from "drizzle-orm";
import {
	boolean,
	index,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";
import { createdAt, uuidV7PrimaryKey } from "../db/columns";
import { memberRole } from "../members/member.entity";
import { organization } from "../organizations/organization.entity";

export const invitationStatus = pgEnum("invitation_status", invitationStatuses);

export const invitation = pgTable(
	"invitation",
	{
		id: uuidV7PrimaryKey(),
		organizationId: uuid()
			.notNull()
			.references(() => organization.id, { onDelete: "cascade" }),
		email: text().notNull(),
		role: memberRole().notNull(),
		standalone: boolean().notNull().default(false),
		invitedBy: text()
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		tokenHash: text().notNull().unique("invitation_token_hash_unique"),
		expiresAt: timestamp({ withTimezone: true }).notNull(),
		status: invitationStatus().notNull(),
		sendCount: integer().notNull().default(0),
		sendStartedAt: timestamp({ withTimezone: true }).notNull(),
		sentAt: timestamp({ withTimezone: true }),
		cancelledBy: text().references(() => user.id, { onDelete: "set null" }),
		createdAt: createdAt(),
	},
	(table) => [
		uniqueIndex("invitation_organization_id_email_pending_uidx")
			.on(table.organizationId, table.email)
			.where(sql`${table.status} = 'pending'`),
		index("invitation_email_pending_idx")
			.on(table.email)
			.where(sql`${table.status} = 'pending'`),
	],
);
