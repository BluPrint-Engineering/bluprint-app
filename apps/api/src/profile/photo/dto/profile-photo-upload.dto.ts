import { profilePhotoUploadSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ProfilePhotoUploadDto extends createZodDto(
	profilePhotoUploadSchema,
) {}
