import { invitationSignUpSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class InvitationSignUpDto extends createZodDto(invitationSignUpSchema) {}
