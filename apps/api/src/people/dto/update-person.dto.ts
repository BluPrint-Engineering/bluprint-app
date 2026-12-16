import { updatePersonSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class UpdatePersonDto extends createZodDto(updatePersonSchema) {}
