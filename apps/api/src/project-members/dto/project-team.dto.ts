import { projectTeamSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ProjectTeamDto extends createZodDto(projectTeamSchema) {}
