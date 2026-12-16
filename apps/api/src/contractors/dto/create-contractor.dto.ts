import { createContractorSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreateContractorDto extends createZodDto(createContractorSchema) {}
