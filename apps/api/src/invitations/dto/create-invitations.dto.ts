import { createInvitationsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreateInvitationsDto extends createZodDto(
	createInvitationsSchema,
) {}
