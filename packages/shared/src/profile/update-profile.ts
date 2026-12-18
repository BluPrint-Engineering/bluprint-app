import { z } from "zod";
import {
	PERSON_NAME_MAX_LENGTH,
	PERSON_NAME_MIN_LENGTH,
	personNameSchema,
} from "../people/person-name.js";
import {
	PROFILE_PHOTO_MAX_BYTES,
	PROFILE_PHOTO_SIDE,
} from "./profile-photo.js";

export const updateProfileSchema = z.object({
	name: personNameSchema.meta({
		description: `The person's new full name: ${PERSON_NAME_MIN_LENGTH} to ${PERSON_NAME_MAX_LENGTH} characters once surrounding spaces are dropped.`,
		example: "Maria Souza",
	}),
	photo: z
		.enum(["uploaded", "removed"])
		.optional()
		.meta({
			description: `\`uploaded\` confirms the photo sent through the upload link: a square JPEG of at most ${PROFILE_PHOTO_SIDE} px per side and ${PROFILE_PHOTO_MAX_BYTES} bytes. \`removed\` takes the photo off. Without the field the photo does not change.`,
		}),
});

export type UpdateProfile = z.infer<typeof updateProfileSchema>;
