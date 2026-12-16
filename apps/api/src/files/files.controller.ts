import { Controller, Get, Param, Redirect } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { FileParamsDto } from "./dto/file-params.dto";
import { FilesService } from "./files.service";

@ApiTags("Files")
@Controller("files")
export class FilesController {
	constructor(private readonly files: FilesService) {}

	@Get(":fileId")
	@Redirect()
	@ApiOperation({
		summary: "Open a file",
		description:
			"Redirects to a signed link that reads the confirmed file from storage. The link changes only when the hour turns, so a browser reuses the image it already downloaded, and it stays valid 5 minutes past that turn. A file that does not exist, is not confirmed, or belongs to a project the caller cannot see answers `404 FILE_NOT_FOUND`.",
	})
	@ApiResponse({
		status: 302,
		description: "Redirects to the file's signed read link.",
		headers: {
			Location: {
				description: "The signed read link.",
				schema: { type: "string", format: "uri" },
			},
		},
	})
	@ApiErrorResponses(400, 401, 404)
	async open(
		@Session() session: UserSession,
		@Param() params: FileParamsDto,
	): Promise<{ url: string }> {
		return { url: await this.files.readUrl(session.user.id, params.fileId) };
	}
}
