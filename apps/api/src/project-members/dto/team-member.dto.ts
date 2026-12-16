import { teamMemberSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class TeamMemberDto extends createZodDto(teamMemberSchema) {}
