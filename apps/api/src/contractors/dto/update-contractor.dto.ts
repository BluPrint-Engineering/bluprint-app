import { updateContractorSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class UpdateContractorDto extends createZodDto(updateContractorSchema) {}
