import { contractorParamsSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class ContractorParamsDto extends createZodDto(contractorParamsSchema) {}
