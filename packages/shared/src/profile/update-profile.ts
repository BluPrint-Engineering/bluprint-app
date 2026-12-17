import { z } from "zod";
import {
	PERSON_NAME_MAX_LENGTH,
	PERSON_NAME_MIN_LENGTH,
	personNameSchema,
} from "../people/person-name.js";

export const updateProfileSchema = z.object({
	name: personNameSchema.meta({
		description: `The person's new full name: ${PERSON_NAME_MIN_LENGTH} to ${PERSON_NAME_MAX_LENGTH} characters once surrounding spaces are dropped.`,
		example: "Maria Souza",
	}),
});

export type UpdateProfile = z.infer<typeof updateProfileSchema>;
