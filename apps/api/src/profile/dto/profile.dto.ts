import { profileSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ProfileDto extends createZodDto(profileSchema) {}
