import { teamMemberParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class TeamMemberParamsDto extends createZodDto(teamMemberParamsSchema) {}
