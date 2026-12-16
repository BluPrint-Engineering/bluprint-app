import { foreignKey, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { discipline } from "../disciplines/discipline.entity";
import { contractor } from "./contractor.entity";

export const contractorDiscipline = pgTable(
	"contractor_discipline",
	{
		contractorId: uuid().notNull(),
		disciplineId: uuid().notNull(),
		projectId: uuid().notNull(),
	},
	(table) => [
		primaryKey({
			name: "contractor_discipline_pk",
			columns: [table.contractorId, table.disciplineId],
		}),
		foreignKey({
			name: "contractor_discipline_contractor_fk",
			columns: [table.contractorId, table.projectId],
			foreignColumns: [contractor.id, contractor.projectId],
		}).onDelete("cascade"),
		foreignKey({
			name: "contractor_discipline_discipline_fk",
			columns: [table.disciplineId, table.projectId],
			foreignColumns: [discipline.id, discipline.projectId],
		}).onDelete("cascade"),
	],
);
