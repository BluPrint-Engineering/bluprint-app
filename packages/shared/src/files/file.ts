import { z } from "zod";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;

export const filePurposes = ["plan", "pin_photo", "thumbnail"] as const;

export const fileContentTypes = ["image/png", "image/jpeg"] as const;

export const filePurposeSchema = z.enum(filePurposes).meta({
	description:
		"What the file is for: `plan` (a floor plan), `pin_photo` (a pin's photo) or `thumbnail` (the small copy of a pin's photo).",
});

export const fileContentTypeSchema = z.enum(fileContentTypes).meta({
	description:
		"The file's type. The upload link signs it, and confirming checks the file's first bytes against it.",
});

export const createFileUploadSchema = z.object({
	id: z.uuidv7().meta({
		description:
			"The file's id, a UUID v7 the device generates and keeps across retries: sending it again answers a new link for the same file instead of creating another.",
		example: "0190a000-0000-7000-8000-000000000001",
	}),
	purpose: filePurposeSchema,
	contentType: fileContentTypeSchema,
	size: z
		.int()
		.min(1)
		.max(MAX_FILE_BYTES)
		.meta({
			description: `The file's size in bytes, at most ${MAX_FILE_BYTES} (20 MB).`,
			example: 482_133,
		}),
});

export const fileUploadSchema = z.object({
	id: z.uuid().meta({ description: "The file's id." }),
	uploadUrl: z.url().nullable().meta({
		description:
			"Where to send the file with a `PUT`, with a `Content-Type` header equal to the requested type; it lasts 5 minutes. `null` when the file was already confirmed: there is nothing to send, and confirming again answers the file.",
	}),
});

export const storedFileSchema = z.object({
	id: z.uuid().meta({ description: "The file's id." }),
	purpose: filePurposeSchema,
	contentType: fileContentTypeSchema,
	size: z.int().min(1).max(MAX_FILE_BYTES).meta({
		description: "The size of the file in storage, in bytes.",
	}),
	width: z.int().positive().meta({
		description:
			"The image's width in pixels, as a browser shows it: a JPEG's orientation is applied.",
	}),
	height: z.int().positive().meta({
		description:
			"The image's height in pixels, as a browser shows it: a JPEG's orientation is applied.",
	}),
});

export const projectFileParamsSchema = z.object({
	id: z.uuid().meta({ description: "The project's id." }),
	fileId: z.uuid().meta({ description: "The file's id." }),
});

export const fileParamsSchema = z.object({
	fileId: z.uuid().meta({ description: "The file's id." }),
});

export type FilePurpose = z.infer<typeof filePurposeSchema>;
export type FileContentType = z.infer<typeof fileContentTypeSchema>;
export type CreateFileUpload = z.infer<typeof createFileUploadSchema>;
export type FileUpload = z.infer<typeof fileUploadSchema>;
export type StoredFile = z.infer<typeof storedFileSchema>;
