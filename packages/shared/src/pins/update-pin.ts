import { z } from "zod";
import { pinDescriptionSchema, pinTitleSchema } from "./create-pin.js";

export const updatePinSchema = z
	.object({
		title: pinTitleSchema.optional(),
		description: pinDescriptionSchema.nullish().meta({
			description:
				"The new description; null or an empty string clears it. Omit to keep it.",
		}),
		roomId: z.uuid().toLowerCase().nullish().meta({
			description:
				"A room at the pin's location, or null for none; null is refused where the location has rooms. Omit to keep it.",
		}),
		contractorId: z.uuid().toLowerCase().nullish().meta({
			description:
				"An active contractor serving the pin's discipline, or null for none. Omit to keep it.",
		}),
	})
	.refine(
		(fields) => Object.values(fields).some((value) => value !== undefined),
		{ message: "Send a title, description, room or contractor to change." },
	);

export type UpdatePin = z.infer<typeof updatePinSchema>;
