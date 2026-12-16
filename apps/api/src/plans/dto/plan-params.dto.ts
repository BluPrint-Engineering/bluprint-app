import { planParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class PlanParamsDto extends createZodDto(planParamsSchema) {}
