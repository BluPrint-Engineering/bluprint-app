import type { ProfilePhotoUpload } from "@bluprint/shared";
import { Controller, Get, Param, Post, Redirect } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { ProfilePhotoParamsDto } from "./dto/profile-photo-params.dto";
import { ProfilePhotoUploadDto } from "./dto/profile-photo-upload.dto";
import { ProfilePhotoService } from "./profile-photo.service";

@ApiTags("Profile")
@Controller()
export class ProfilePhotoController {
	constructor(private readonly photos: ProfilePhotoService) {}

	@Post("me/photo-uploads")
	@ApiOperation({
		summary: "Ask for a profile photo upload link",
		description:
			"Answers a signed `PUT` link, valid 5 minutes, to send the signed-in person's own photo straight to storage as `image/jpeg`; the route takes no account id. Each person has one upload place, so a new link overwrites an earlier upload. The photo only becomes the person's own when `PATCH /api/me/profile` saves it with `photo: \"uploaded\"`.",
	})
	@ZodResponse({
		status: 201,
		description: "The link to upload the photo.",
		type: ProfilePhotoUploadDto,
	})
	@ApiErrorResponses(401)
	requestUpload(@Session() session: UserSession): Promise<ProfilePhotoUpload> {
		return this.photos.requestUpload(session.user.id);
	}

	@Get("profile-photos/:photoId")
	@Redirect()
	@ApiOperation({
		summary: "Open a profile photo",
		description:
			"Redirects to a signed link that reads the photo from storage, for anyone signed in who has the photo's address. The link changes only when the hour turns, so a browser reuses the image it already downloaded, and it stays valid 5 minutes past that turn. A photo that no longer exists is not checked here: its link answers with the storage's own error.",
	})
	@ApiResponse({
		status: 302,
		description: "Redirects to the photo's signed read link.",
		headers: {
			Location: {
				description: "The signed read link.",
				schema: { type: "string", format: "uri" },
			},
		},
	})
	@ApiErrorResponses(400, 401)
	async open(@Param() params: ProfilePhotoParamsDto): Promise<{ url: string }> {
		return { url: await this.photos.readUrl(params.photoId) };
	}
}
