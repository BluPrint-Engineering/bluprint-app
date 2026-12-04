import { subtreeDisciplinesSchema } from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class SubtreeDisciplinesDto extends createZodDto(
	subtreeDisciplinesSchema,
) {}
