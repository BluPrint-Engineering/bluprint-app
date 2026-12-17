import { teamAdditionSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class TeamAdditionDto extends createZodDto(teamAdditionSchema) {}
