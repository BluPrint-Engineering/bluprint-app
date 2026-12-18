import { z } from "zod";

export const newProjectSchema = z.object({
	id: z.uuid().meta({ description: "The project's id." }),
	name: z.string().meta({
		description: "The project's name.",
		example: "Residencial Aurora",
	}),
	addedByImage: z
		.string()
		.meta({
			description:
				"The profile photo address of the person who added the caller, or null.",
		})
		.nullable(),
	addedBy: z.string().meta({
		description: "The name of who added the caller to the project.",
		example: "Rafael Souza",
	}),
});

export const newProjectListSchema = z.object({
	projects: z.array(newProjectSchema).meta({
		description:
			"The caller's new projects not yet opened whose notice they have not closed, the most recently added first: what the notice above the project list shows. Empty when there is no notice to show.",
	}),
});

export type NewProject = z.infer<typeof newProjectSchema>;
export type NewProjectList = z.infer<typeof newProjectListSchema>;
