import {
	addPinPhotoSchema,
	pinPhotoParamsSchema,
	replacePinPhotoSchema,
	rotatePinPhotoSchema,
} from "@bluprint/shared";
import { createZodDto } from "nestjs-zod";

export class AddPinPhotoDto extends createZodDto(addPinPhotoSchema) {}
export class ReplacePinPhotoDto extends createZodDto(replacePinPhotoSchema) {}
export class RotatePinPhotoDto extends createZodDto(rotatePinPhotoSchema) {}
export class PinPhotoParamsDto extends createZodDto(pinPhotoParamsSchema) {}
