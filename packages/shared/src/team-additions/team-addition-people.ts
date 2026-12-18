import { z } from "zod";
import { defaultRoleSchema } from "../roles.js";

export const PEOPLE_SEARCH_LIMIT = 20;

export const teamAdditionPersonSchema = z.object({
	userId: z.string().meta({
		description: "The person's user id: Better Auth's text id, not a UUID.",
	}),
	name: z.string().meta({
		description: "The person's name.",
		example: "Fábio Lima",
	}),
	image: z
		.string()
		.meta({ description: "The person’s profile photo address, or null." })
		.nullable(),
	role: defaultRoleSchema.meta({
		description:
			"The person's default role in the organization, which the screen preselects as their role on the projects (RF-123). `admin` marks someone who already reaches every project and cannot be added.",
		example: "assistant",
	}),
});

export const teamAdditionPeopleSchema = z.object({
	people: z.array(teamAdditionPersonSchema).meta({
		description: `Up to ${PEOPLE_SEARCH_LIMIT} people of the caller's organization, by name, possibly empty. Never anyone from another organization.`,
	}),
});

export type TeamAdditionPerson = z.infer<typeof teamAdditionPersonSchema>;
export type TeamAdditionPeople = z.infer<typeof teamAdditionPeopleSchema>;
