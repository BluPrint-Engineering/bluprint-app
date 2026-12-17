import { createInvitationsResultSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreateInvitationsResultDto extends createZodDto(
	createInvitationsResultSchema,
) {}
