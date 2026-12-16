import { personSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class PersonDto extends createZodDto(personSchema) {}
