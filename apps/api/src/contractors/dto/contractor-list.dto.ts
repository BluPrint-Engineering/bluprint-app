import { contractorListSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ContractorListDto extends createZodDto(contractorListSchema) {}
