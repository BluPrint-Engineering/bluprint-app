import { teamAdditionPeopleSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class TeamAdditionPeopleDto extends createZodDto(
	teamAdditionPeopleSchema,
) {}
