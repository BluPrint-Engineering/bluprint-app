import {
	createPinSchema,
	movePinSchema,
	pinListQuerySchema,
	pinListSchema,
	pinParamsSchema,
	pinSchema,
} from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class CreatePinDto extends createZodDto(createPinSchema) {}
export class MovePinDto extends createZodDto(movePinSchema) {}
export class PinDto extends createZodDto(pinSchema) {}
export class PinListDto extends createZodDto(pinListSchema) {}
export class PinListQueryDto extends createZodDto(pinListQuerySchema) {}
export class PinParamsDto extends createZodDto(pinParamsSchema) {}
