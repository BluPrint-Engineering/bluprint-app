import { personParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class PersonParamsDto extends createZodDto(personParamsSchema) {}
