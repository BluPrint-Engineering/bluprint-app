import { z } from "zod";
import { newPinPhotoSchema } from "./create-pin.js";
import { pinParamsSchema } from "./pin.js";

export const addPinPhotoSchema = newPinPhotoSchema;

export const replacePinPhotoSchema = newPinPhotoSchema.omit({ id: true });

export const rotatePinPhotoSchema = z.object({
	quarterTurns: z
		.union([z.literal(1), z.literal(2), z.literal(3)])
		.meta({ description: "Clockwise quarter turns: 1, 2 or 3." }),
});

export const pinPhotoParamsSchema = pinParamsSchema.extend({
	photoId: z.uuidv7().toLowerCase().meta({ description: "The photo's id." }),
});

export type AddPinPhoto = z.infer<typeof addPinPhotoSchema>;
export type ReplacePinPhoto = z.infer<typeof replacePinPhotoSchema>;
export type RotatePinPhoto = z.infer<typeof rotatePinPhotoSchema>;
