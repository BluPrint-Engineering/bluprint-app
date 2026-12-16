import { fileUploadSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class FileUploadDto extends createZodDto(fileUploadSchema) {}
