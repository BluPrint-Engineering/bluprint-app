import { storedFileSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class StoredFileDto extends createZodDto(storedFileSchema) {}
