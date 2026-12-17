import { teamAdditionPeopleQuerySchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class TeamAdditionPeopleQueryDto extends createZodDto(
	teamAdditionPeopleQuerySchema,
) {}
