import { z } from "zod";
import { defaultRoleSchema } from "../roles.js";

export const personIdentityShape = {
	userId: z.string().meta({ description: "The person's account id." }),
	name: z.string().meta({
		description: "The person's name.",
		example: "Carla Mendes",
	}),
	image: z
		.string()
		.meta({ description: "The person’s profile photo address, or null." })
		.nullable(),
	email: z.string().meta({
		description: "The e-mail the person signs in with.",
		example: "carla@horizonte.test",
	}),
	role: defaultRoleSchema.meta({
		description:
			"The person's default role in the organization. It only suggests a role in the interface and never authorizes anything.",
	}),
};
