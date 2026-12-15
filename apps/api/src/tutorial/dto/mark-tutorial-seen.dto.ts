import { markTutorialSeenSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class MarkTutorialSeenDto extends createZodDto(markTutorialSeenSchema) {}
