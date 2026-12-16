import { savedPlansSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class SavedPlansDto extends createZodDto(savedPlansSchema) {}
