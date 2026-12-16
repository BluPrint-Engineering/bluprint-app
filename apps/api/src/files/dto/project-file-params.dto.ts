import { projectFileParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ProjectFileParamsDto extends createZodDto(
	projectFileParamsSchema,
) {}
