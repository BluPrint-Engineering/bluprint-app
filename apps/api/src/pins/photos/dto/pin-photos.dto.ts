import {
	addPinPhotoSchema,
	pinPhotoParamsSchema,
	replacePinPhotoSchema,
} from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class AddPinPhotoDto extends createZodDto(addPinPhotoSchema) {}
export class ReplacePinPhotoDto extends createZodDto(replacePinPhotoSchema) {}
export class PinPhotoParamsDto extends createZodDto(pinPhotoParamsSchema) {}
