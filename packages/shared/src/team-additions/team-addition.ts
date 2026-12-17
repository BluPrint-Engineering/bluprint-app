import { z } from "zod";
import { effectiveRoleSchema } from "../roles.js";

export const MAX_TEAM_ADDITION_PEOPLE = 30;

export const teamAdditionSchema = z.object({
	people: z
		.array(
			z.object({
				userId: z.string().min(1).meta({
					description:
						"The person's user id: Better Auth's text id, not a UUID.",
				}),
				role: effectiveRoleSchema.meta({
					description:
						"The person's role on every project of the batch. Only an admin may give `manager`.",
					example: "assistant",
				}),
			}),
		)
		.min(1)
		.max(MAX_TEAM_ADDITION_PEOPLE)
		.refine(
			(people) =>
				new Set(people.map(({ userId }) => userId)).size === people.length,
			{ message: "Each person can appear only once." },
		)
		.meta({
			description: `The people to add, 1 to ${MAX_TEAM_ADDITION_PEOPLE}, each once, with one role each.`,
		}),
	projectIds: z
		.array(z.uuid().toLowerCase())
		.min(1)
		.refine((ids) => new Set(ids).size === ids.length, {
			message: "Each project can appear only once.",
		})
		.meta({
			description:
				"The projects every person goes on, at least one, each once whatever the letter case of its id.",
		}),
});

export type TeamAddition = z.infer<typeof teamAdditionSchema>;
