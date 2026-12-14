import { z } from "zod";

export const DISCIPLINE_NAME_MAX_LENGTH = 60;

export const disciplineNameSchema = z
	.string()
	.trim()
	.min(1)
	.max(DISCIPLINE_NAME_MAX_LENGTH)
	.meta({
		description: `The discipline's name, trimmed, 1 to ${DISCIPLINE_NAME_MAX_LENGTH} characters. Unique in the project, ignoring accents, case and repeated spaces, and never "Geral".`,
		example: "Pintura",
	});

export const newDisciplineSchema = z.object({
	id: z.uuid().meta({
		description:
			"The discipline's id, chosen by the client and kept across retries: sending it again answers the discipline already created instead of creating another (ADR 0085).",
		example: "0190a000-0000-7000-8000-0000000000d1",
	}),
	name: disciplineNameSchema,
	appliesEverywhere: z.boolean().meta({
		description:
			"True when the discipline applies at every unit and common area, false when it applies only where it is turned on. Fixed once created (ADR 0081).",
	}),
});

export const createDisciplineSchema = newDisciplineSchema.extend({
	turnedOnAt: z.uuid().optional().meta({
		description:
			"The location the discipline is created from. It is turned on there in the same transaction as the creation, whatever the discipline's scope; other locations follow the scope. Only the first request with this id does it: repeating the id changes nothing, so a later change at that location stays. A location that does not exist answers 404 and nothing is created.",
	}),
});

export type NewDiscipline = z.infer<typeof newDisciplineSchema>;

export type CreateDiscipline = z.infer<typeof createDisciplineSchema>;
