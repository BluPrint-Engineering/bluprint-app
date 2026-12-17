import { invitationParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class InvitationParamsDto extends createZodDto(invitationParamsSchema) {}
