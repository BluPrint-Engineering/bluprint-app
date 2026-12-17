import { z } from "zod";
import { newPinPhotoSchema } from "./create-pin.js";
import { pinParamsSchema } from "./pin.js";

export const addPinPhotoSchema = newPinPhotoSchema;

export const replacePinPhotoSchema = newPinPhotoSchema.omit({ id: true });

export const pinPhotoParamsSchema = pinParamsSchema.extend({
	photoId: z.uuidv7().toLowerCase().meta({ description: "The photo's id." }),
});

export type AddPinPhoto = z.infer<typeof addPinPhotoSchema>;
export type ReplacePinPhoto = z.infer<typeof replacePinPhotoSchema>;
