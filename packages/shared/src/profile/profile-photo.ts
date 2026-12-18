import { z } from "zod";

export const PROFILE_PHOTO_SIDE = 512;
export const PROFILE_PHOTO_MAX_BYTES = 1_048_576;

export const PHOTO_NOT_UPLOADED = "PHOTO_NOT_UPLOADED";
export const PHOTO_INVALID = "PHOTO_INVALID";

export const profilePhotoUploadSchema = z.object({
	uploadUrl: z.url().meta({
		description:
			"Where to send the photo with a `PUT` whose `Content-Type` is `image/jpeg`; it lasts 5 minutes. Each person has one upload place, so a new link overwrites an earlier upload.",
	}),
});

export const profilePhotoParamsSchema = z.object({
	photoId: z.uuid().meta({ description: "The profile photo's id." }),
});

export type ProfilePhotoUpload = z.infer<typeof profilePhotoUploadSchema>;
