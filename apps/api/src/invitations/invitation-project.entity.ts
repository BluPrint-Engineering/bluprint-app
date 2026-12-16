import {
	index,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uuid,
} from "drizzle-orm/pg-core";
import { user } from "../auth/auth.entity";
import { createdAt } from "../db/columns";
import { projectMemberRole } from "../project-members/project-member.entity";
import { project } from "../projects/project.entity";
import { invitation } from "./invitation.entity";

export const invitationProject = pgTable(
	"invitation_project",
	{
		invitationId: uuid()
			.notNull()
			.references(() => invitation.id, { onDelete: "cascade" }),
		projectId: uuid()
			.notNull()
			.references(() => project.id, { onDelete: "cascade" }),
		role: projectMemberRole().notNull(),
		invitedBy: text()
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		cancelledAt: timestamp({ withTimezone: true }),
		createdAt: createdAt(),
	},
	(table) => [
		primaryKey({ columns: [table.invitationId, table.projectId] }),
		index("invitation_project_project_id_idx").on(table.projectId),
	],
);
