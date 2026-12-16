import { setTeamRoleSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class SetTeamRoleDto extends createZodDto(setTeamRoleSchema) {}
