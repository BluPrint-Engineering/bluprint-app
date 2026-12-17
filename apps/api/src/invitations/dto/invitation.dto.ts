import { invitationSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class InvitationDto extends createZodDto(invitationSchema) {}
