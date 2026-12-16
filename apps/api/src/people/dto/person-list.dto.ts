import { personListSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class PersonListDto extends createZodDto(personListSchema) {}
