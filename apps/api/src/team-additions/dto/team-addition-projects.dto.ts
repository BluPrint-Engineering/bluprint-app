import { teamAdditionProjectsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class TeamAdditionProjectsDto extends createZodDto(
	teamAdditionProjectsSchema,
) {}
