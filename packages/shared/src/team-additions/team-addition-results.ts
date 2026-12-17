import { z } from "zod";

export const teamAdditionOutcomes = ["added", "already_member"] as const;

export const teamAdditionResultsSchema = z.object({
	results: z
		.array(
			z.object({
				userId: z.string().meta({ description: "The person's user id." }),
				projectId: z.uuid().meta({ description: "The project's id." }),
				outcome: z.enum(teamAdditionOutcomes).meta({
					description:
						"`added`: the person is now on the project's team with the role asked for. `already_member`: the person was already on it and keeps the role they had.",
					example: "added",
				}),
			}),
		)
		.meta({
			description:
				"One result per person and project, person by person in the order sent, each person's projects in the order sent.",
		}),
});

export type TeamAdditionOutcome = (typeof teamAdditionOutcomes)[number];
export type TeamAdditionResults = z.infer<typeof teamAdditionResultsSchema>;
