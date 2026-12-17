import {
	disciplinePendingCountsSchema,
	locationPendingCountsSchema,
} from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class LocationPendingCountsDto extends createZodDto(
	locationPendingCountsSchema,
) {}
export class DisciplinePendingCountsDto extends createZodDto(
	disciplinePendingCountsSchema,
) {}
