import { z } from "zod";
import { projectParamsSchema } from "../projects/project-params.js";
import {
	newPinPhotoSchema,
	PIN_PHOTO_LIMIT,
	pinCoordinates,
	pinDescriptionSchema,
	pinTitleSchema,
} from "./create-pin.js";

export const pinStatuses = ["pending", "completed"] as const;
export const pinStatusSchema = z.enum(pinStatuses);
export type PinStatus = z.infer<typeof pinStatusSchema>;

const pinPhotoSchema = newPinPhotoSchema.extend({
	position: z
		.int()
		.min(0)
		.max(PIN_PHOTO_LIMIT - 1)
		.meta({ description: "Zero-based position in the pin's photo list." }),
});

const pinFieldsSchema = z.object({
	id: z.uuidv7().meta({ description: "The pin's device-generated id." }),
	projectId: z.uuid().meta({ description: "The project that owns the pin." }),
	planId: z.uuid().meta({
		description: "The plan the pin is on, current or previous revision.",
	}),
	locationId: z.uuid().meta({ description: "The plan's location." }),
	number: z.int().positive().meta({
		description:
			"The pin's sequential number in the location, independent of the plan.",
	}),
	disciplineId: z.uuid().meta({
		description: "The discipline recorded on the pin, never General.",
	}),
	roomId: z
		.uuid()
		.nullable()
		.meta({ description: "The room at the pin's location, if any." }),
	contractorId: z
		.uuid()
		.nullable()
		.meta({ description: "The contractor assigned to the pin, if any." }),
	title: pinTitleSchema,
	...pinCoordinates,
	status: pinStatusSchema.meta({
		description: "Whether the pin is pending or completed.",
	}),
});

export const pinSchema = pinFieldsSchema.extend({
	description: pinDescriptionSchema.nullable(),
	createdBy: z
		.string()
		.meta({
			description: "The creator's user id, if the account still exists.",
		})
		.nullable(),
	createdAt: z.iso
		.datetime()
		.meta({ description: "When the pin was created." }),
	updatedAt: z.iso
		.datetime()
		.meta({ description: "When the pin was last changed." }),
	completedBy: z
		.string()
		.meta({
			description:
				"The user id of the person who completed the pin, if the account still exists.",
		})
		.nullable(),
	completedAt: z.iso.datetime().nullable().meta({
		description: "When the pin was completed, or null while pending.",
	}),
	photos: z.array(pinPhotoSchema).max(PIN_PHOTO_LIMIT).meta({
		description:
			"The pin's photos in display order. GET /api/files/{fileId} opens the image or thumbnail.",
	}),
});

const pinListItemSchema = pinFieldsSchema.extend({
	photoCount: z
		.int()
		.min(0)
		.max(PIN_PHOTO_LIMIT)
		.meta({ description: "How many photos the pin has." }),
});

export const pinListSchema = z.object({
	items: z.array(pinListItemSchema).meta({
		description: "Pins on the selected plan, in ascending pin number order.",
	}),
});

export const pinListQuerySchema = z.object({
	status: z.enum(["pending", "all"]).default("pending").meta({
		description: "Show only pending pins (default), or all pins on this plan.",
	}),
});

export const pinParamsSchema = projectParamsSchema.extend({
	pinId: z.uuidv7().toLowerCase().meta({ description: "The pin's id." }),
});

export type Pin = z.infer<typeof pinSchema>;
export type PinList = z.infer<typeof pinListSchema>;
export type PinListQuery = z.infer<typeof pinListQuerySchema>;
