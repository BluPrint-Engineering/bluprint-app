import { planSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class PlanDto extends createZodDto(planSchema) {}
