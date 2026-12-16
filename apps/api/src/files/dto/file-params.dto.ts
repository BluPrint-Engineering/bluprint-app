import { fileParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class FileParamsDto extends createZodDto(fileParamsSchema) {}
