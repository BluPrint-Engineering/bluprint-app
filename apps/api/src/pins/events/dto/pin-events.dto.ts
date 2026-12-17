import {
	createPinCommentSchema,
	pinEventListSchema,
	pinEventSchema,
} from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreatePinCommentDto extends createZodDto(createPinCommentSchema) {}
export class PinEventDto extends createZodDto(pinEventSchema) {}
export class PinEventListDto extends createZodDto(pinEventListSchema) {}
