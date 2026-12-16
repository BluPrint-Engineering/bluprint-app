import { createPlanSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreatePlanDto extends createZodDto(createPlanSchema) {}
