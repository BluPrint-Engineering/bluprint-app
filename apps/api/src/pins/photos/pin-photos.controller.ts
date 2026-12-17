import type { Pin } from "@bluprint/shared";
import {
	Body,
	Controller,
	Delete,
	HttpCode,
	Param,
	Post,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { ProjectUseInterceptor } from "../../projects/project-use.interceptor";
import { PinDto, PinParamsDto } from "../dto/pins.dto";
import {
	AddPinPhotoDto,
	PinPhotoParamsDto,
	ReplacePinPhotoDto,
	RotatePinPhotoDto,
} from "./dto/pin-photos.dto";
import { PinPhotosService } from "./pin-photos.service";

const WRITE_CHECKS =
	"Checks run in this order: the project is visible (`404 PROJECT_NOT_FOUND`), it is not delivered (`409 PROJECT_DELIVERED`), then the pin exists in it (`404 PIN_NOT_FOUND`). A delivered project keeps its photos as they were.";

@ApiTags("Pins")
@Controller("projects/:id/pins/:pinId/photos")
@UseInterceptors(ProjectUseInterceptor)
export class PinPhotosController {
	constructor(private readonly photos: PinPhotosService) {}

	@Post()
	@ApiOperation({
		summary: "Add a photo to a saved pin",
		description: `A manager, assistant or organization admin adds a photo in the next position, up to three photos in total counting the saved ones; a fourth answers \`409 PIN_PHOTO_LIMIT\`. The photo and its thumbnail must be confirmed in the project, else \`409 FILE_NOT_READY\` with the refused ids. A repeat with a photo id already on this pin answers the pin and writes nothing; an id used by another pin answers \`409 PIN_PHOTO_ID_TAKEN\`. A change writes a photos_changed line. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 201,
		description: "The pin, with its photos in position order.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	add(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
		@Body() body: AddPinPhotoDto,
	): Promise<Pin> {
		return this.photos.add(session.user.id, params.id, params.pinId, body);
	}

	@Post(":photoId/rotate")
	@HttpCode(200)
	@ApiOperation({
		summary: "Rotate a saved photo and its thumbnail",
		description: `A manager, assistant or organization admin turns the photo and its thumbnail by 1, 2 or 3 clockwise quarter turns. The JPEG is not re-encoded: its blocks are transposed, so four quarter turns of a photo whose sides are whole blocks give back the same image, and the same bytes when the photo's Huffman table covers every turn; when it does not, the tables are rebuilt. A side that is not a whole block loses the partial edge block on the first turn. The turned files replace the old ones, which the existing cleanup removes. A photo that is not a baseline JPEG, or carries an EXIF orientation, answers \`409 PIN_PHOTO_NOT_ROTATABLE\`. A photo not on this pin answers \`404 PIN_PHOTO_NOT_FOUND\`. A change writes a photos_changed line. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The pin, with the turned photo in the same position.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	rotate(
		@Session() session: UserSession,
		@Param() params: PinPhotoParamsDto,
		@Body() body: RotatePinPhotoDto,
	): Promise<Pin> {
		return this.photos.rotate(
			session.user.id,
			params.id,
			params.pinId,
			params.photoId,
			body,
		);
	}

	@Post(":photoId/replace")
	@HttpCode(200)
	@ApiOperation({
		summary: "Replace the files of a saved photo",
		description: `A manager, assistant or organization admin gives the photo a new file and thumbnail, confirmed in the project, else \`409 FILE_NOT_READY\`. The photo keeps its id and position. Sending the files it already has writes nothing. The old files are removed. A photo not on this pin answers \`404 PIN_PHOTO_NOT_FOUND\`. A change writes a photos_changed line. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The pin, with the replaced photo in the same position.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	replace(
		@Session() session: UserSession,
		@Param() params: PinPhotoParamsDto,
		@Body() body: ReplacePinPhotoDto,
	): Promise<Pin> {
		return this.photos.replace(
			session.user.id,
			params.id,
			params.pinId,
			params.photoId,
			body,
		);
	}

	@Delete(":photoId")
	@HttpCode(200)
	@ApiOperation({
		summary: "Delete a photo of a saved pin",
		description: `The pin's author, a manager of the project or an organization admin deletes the photo; another assistant answers \`403 FORBIDDEN\`. The last photo stays: it answers \`409 PIN_PHOTO_LAST\`. The remaining photos move to positions 0 and 1. A photo not on this pin answers \`404 PIN_PHOTO_NOT_FOUND\`. The photo's files are removed. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The pin, with the remaining photos in position order.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	remove(
		@Session() session: UserSession,
		@Param() params: PinPhotoParamsDto,
	): Promise<Pin> {
		return this.photos.remove(
			session.user.id,
			params.id,
			params.pinId,
			params.photoId,
		);
	}
}
