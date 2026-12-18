import { deleteAccountSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class DeleteAccountDto extends createZodDto(deleteAccountSchema) {}
