import { updatePinSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class UpdatePinDto extends createZodDto(updatePinSchema) {}
