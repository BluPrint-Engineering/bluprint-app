import { profilePhotoParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ProfilePhotoParamsDto extends createZodDto(
	profilePhotoParamsSchema,
) {}
