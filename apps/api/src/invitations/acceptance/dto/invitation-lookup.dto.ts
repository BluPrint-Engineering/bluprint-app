import { invitationLookupSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class InvitationLookupDto extends createZodDto(invitationLookupSchema) {}
