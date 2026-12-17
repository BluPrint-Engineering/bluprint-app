import { newProjectListSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class NewProjectListDto extends createZodDto(newProjectListSchema) {}
