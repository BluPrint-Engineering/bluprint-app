import { createFileUploadSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreateFileUploadDto extends createZodDto(createFileUploadSchema) {}
