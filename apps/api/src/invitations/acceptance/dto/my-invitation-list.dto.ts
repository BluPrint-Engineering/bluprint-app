import { myInvitationListSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class MyInvitationListDto extends createZodDto(myInvitationListSchema) {}
