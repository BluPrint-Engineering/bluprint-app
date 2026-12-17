import { z } from "zod";

export const PIN_TITLE_MAX_LENGTH = 60;
export const PIN_PHOTO_LIMIT = 3;

export const pinTitleSchema = z
	.string()
	.trim()
	.min(1)
	.max(PIN_TITLE_MAX_LENGTH)
	.refine(
		(title) => !title.includes("\u0000"),
		"Title must not contain a null character.",
	)
	.meta({ description: "The pin's title, trimmed, 1 to 60 characters." });

export const pinDescriptionSchema = z
	.string()
	.trim()
	.refine(
		(description) => !description.includes("\u0000"),
		"Description must not contain a null character.",
	)
	.meta({ description: "The optional description of the issue." });

export const pinCoordinates = {
	x: z.number().min(0).max(1).meta({
		description: "Horizontal fraction from the left edge of the plan, 0 to 1.",
	}),
	y: z.number().min(0).max(1).meta({
		description: "Vertical fraction from the top edge of the plan, 0 to 1.",
	}),
};

export const newPinPhotoSchema = z.object({
	id: z
		.uuidv7()
		.toLowerCase()
		.meta({ description: "The photo's UUID v7 generated on the device." }),
	fileId: z.uuid().toLowerCase().meta({
		description: "The confirmed file of purpose `pin_photo` in the project.",
	}),
	thumbnailId: z.uuid().toLowerCase().meta({
		description: "The confirmed file of purpose `thumbnail` in the project.",
	}),
});

export const createPinSchema = z.object({
	id: z.uuidv7().toLowerCase().meta({
		description:
			"The pin's UUID v7 generated on the device. Keep it when retrying the request.",
	}),
	planId: z
		.uuid()
		.toLowerCase()
		.meta({ description: "The current plan that receives the pin." }),
	disciplineId: z.uuid().toLowerCase().optional().meta({
		description:
			"Required on the General plan. Omit on a discipline plan to inherit its discipline.",
	}),
	roomId: z.uuid().toLowerCase().nullish().meta({
		description:
			"Required when the location has rooms. Omit or send null on a floor.",
	}),
	contractorId: z.uuid().toLowerCase().nullish().meta({
		description: "An optional active contractor serving the pin's discipline.",
	}),
	title: pinTitleSchema,
	description: pinDescriptionSchema.nullish(),
	...pinCoordinates,
	photos: z
		.array(newPinPhotoSchema)
		.min(1)
		.max(PIN_PHOTO_LIMIT)
		.refine(
			(photos) => new Set(photos.map(({ id }) => id)).size === photos.length,
			"Photo ids must not repeat.",
		)
		.meta({
			description:
				"One to three photos, in display order, with distinct photo ids.",
		}),
});

export type CreatePin = z.infer<typeof createPinSchema>;
