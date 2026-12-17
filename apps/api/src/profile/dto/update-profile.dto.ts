import { updateProfileSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class UpdateProfileDto extends createZodDto(updateProfileSchema) {}
