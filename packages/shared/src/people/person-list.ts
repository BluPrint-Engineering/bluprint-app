import { z } from "zod";
import { personIdentityShape } from "./person-identity.js";

export const personListItemSchema = z.object({
	...personIdentityShape,
	projects: z
		.array(
			z.object({
				projectId: z.uuid().meta({ description: "The project's id." }),
				name: z.string().meta({
					description: "The project's name.",
					example: "Edifício Aurora",
				}),
			}),
		)
		.meta({
			description:
				"The projects the person is a member of, by name, delivered ones included. Always empty for an admin, who reaches every project through the organization and holds no project membership.",
		}),
});

export const personListSchema = z.object({
	people: z.array(personListItemSchema).meta({
		description:
			"Everyone in the organization, by name, in one response: the list does not page, and the screen searches it on the device.",
	}),
});

export type PersonListItem = z.infer<typeof personListItemSchema>;
export type PersonList = z.infer<typeof personListSchema>;
