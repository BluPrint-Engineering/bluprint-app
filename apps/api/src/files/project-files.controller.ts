import type { FileUpload, StoredFile } from "@bluprint/shared";
import {
	Body,
	Controller,
	HttpCode,
	Param,
	Post,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { ProjectParamsDto } from "../projects/dto/project-params.dto";
import { ProjectUseInterceptor } from "../projects/project-use.interceptor";
import { CreateFileUploadDto } from "./dto/create-file-upload.dto";
import { FileUploadDto } from "./dto/file-upload.dto";
import { ProjectFileParamsDto } from "./dto/project-file-params.dto";
import { StoredFileDto } from "./dto/stored-file.dto";
import { FilesService } from "./files.service";

const WHO_WRITES =
	"Anyone linked to the project may do it, and the admin of its organization; a project that cannot be seen answers `404 PROJECT_NOT_FOUND`, and a delivered one `409 PROJECT_DELIVERED`.";

@ApiTags("Files")
@Controller("projects/:id/files")
@UseInterceptors(ProjectUseInterceptor)
export class ProjectFilesController {
	constructor(private readonly files: FilesService) {}

	@Post()
	@ApiOperation({
		summary: "Ask for a file upload link",
		description: `Records the file as pending and answers a link to upload it straight to storage. Sending the same id again answers a new link for the same file; an id already used in another project answers \`409 FILE_ID_TAKEN\`, and a file already confirmed answers no link. Each request first deletes the project's pending files whose last link is more than 1 hour old. ${WHO_WRITES}`,
	})
	@ZodResponse({
		status: 201,
		description: "The link to upload the file.",
		type: FileUploadDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	requestUpload(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
		@Body() body: CreateFileUploadDto,
	): Promise<FileUpload> {
		return this.files.requestUpload(session.user.id, params.id, body);
	}

	@Post(":fileId/confirm")
	@HttpCode(200)
	@ApiOperation({
		summary: "Confirm an uploaded file",
		description: `Copies the upload to the file's own place in storage, which a later upload through the same link never reaches, reads that copy's size and first bytes and marks the file ready. A file that is not a PNG or JPEG of its declared type, whose width and height cannot be read, empty or larger than 20 MB is deleted and answers \`400 FILE_INVALID\`; a file not uploaded yet answers \`409 FILE_NOT_UPLOADED\`. Confirming again answers the same file. A file that is not in the project answers \`404 FILE_NOT_FOUND\`. ${WHO_WRITES}`,
	})
	@ZodResponse({
		status: 200,
		description: "The confirmed file.",
		type: StoredFileDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	confirm(
		@Session() session: UserSession,
		@Param() params: ProjectFileParamsDto,
	): Promise<StoredFile> {
		return this.files.confirm(session.user.id, params.id, params.fileId);
	}
}
