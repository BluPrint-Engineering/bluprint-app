import { z } from "zod";

export const teamAdditionProjectSchema = z.object({
	id: z.uuid().meta({ description: "The project's id." }),
	name: z.string().meta({
		description: "The project's name.",
		example: "Residencial Aurora",
	}),
});

export const teamAdditionProjectsSchema = z.object({
	projects: z.array(teamAdditionProjectSchema).meta({
		description:
			"The projects in progress the caller may add people to, by name: every one of the organization for an admin, only those the caller manages for anyone else. Never a delivered project.",
	}),
});

export type TeamAdditionProject = z.infer<typeof teamAdditionProjectSchema>;
export type TeamAdditionProjects = z.infer<typeof teamAdditionProjectsSchema>;
