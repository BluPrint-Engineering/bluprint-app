import { planListSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class PlanListDto extends createZodDto(planListSchema) {}
