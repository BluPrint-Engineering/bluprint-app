import { invitationListSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class InvitationListDto extends createZodDto(invitationListSchema) {}
