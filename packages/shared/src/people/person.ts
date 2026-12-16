import { z } from "zod";
import { projectStatusSchema } from "../projects/project-status.js";
import { effectiveRoleSchema } from "../roles.js";
import { personIdentityShape } from "./person-identity.js";

export const personProjectSchema = z.object({
	projectId: z.uuid().meta({ description: "The project's id." }),
	name: z.string().meta({
		description: "The project's name.",
		example: "Edifício Aurora",
	}),
	status: projectStatusSchema.meta({
		description: "The project's status: `active` or `delivered`.",
	}),
	role: effectiveRoleSchema.meta({
		description:
			"The person's effective role on this project, the only role that authorizes.",
	}),
});

export const personSchema = z.object({
	...personIdentityShape,
	projects: z.array(personProjectSchema).meta({
		description:
			"The projects the person is a member of, by name, delivered ones included, each with the person's role on it and the project's status. Always empty for an admin.",
	}),
});

export type PersonProject = z.infer<typeof personProjectSchema>;
export type Person = z.infer<typeof personSchema>;
