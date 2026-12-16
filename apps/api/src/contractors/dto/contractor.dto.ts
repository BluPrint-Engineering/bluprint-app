import { contractorSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ContractorDto extends createZodDto(contractorSchema) {}
