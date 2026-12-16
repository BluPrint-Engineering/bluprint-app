import { z } from "zod";
import { defaultRoleSchema } from "../roles.js";

export const updatePersonSchema = z.object({
	role: defaultRoleSchema.meta({
		description:
			"The new default role. `manager` or `assistant` changes only the default role and leaves the person's role on each project as it is. `admin` makes the person an admin of the organization and ends their project memberships.",
		example: "manager",
	}),
});

export type UpdatePerson = z.infer<typeof updatePersonSchema>;
