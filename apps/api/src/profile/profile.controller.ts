import type { Profile } from "@bluprint/shared";
import { Body, Controller, Patch, Req, Res } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { fromNodeHeaders } from "better-auth/node";
import type { Request, Response } from "express";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { ProfileDto } from "./dto/profile.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ProfileService } from "./profile.service";

@ApiTags("Profile")
@Controller("me/profile")
export class ProfileController {
	constructor(private readonly profile: ProfileService) {}

	@Patch()
	@ApiOperation({
		summary: "Change my name",
		description:
			"Saves the signed-in person's own name, trimmed, 3 to 120 characters; the route takes no account id, so nobody changes another person's name. The answer carries the renewed session cookies, so this device's session already reads the new name; the person's other devices read it within 5 minutes, when their cookie cache expires. A name outside 3 to 120 characters once trimmed, or a malformed body, answers `400 VALIDATION_FAILED`. `image` is the account's photo field, `null` until a photo is set. Better Auth's own `POST /api/auth/update-user` is closed and answers `404`.",
	})
	@ZodResponse({
		status: 200,
		description: "The saved profile.",
		type: ProfileDto,
	})
	@ApiErrorResponses(400, 401)
	async update(
		@Session() session: UserSession,
		@Body() body: UpdateProfileDto,
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response,
	): Promise<Profile> {
		const { profile, cookies } = await this.profile.updateName(
			body,
			session.user.image,
			fromNodeHeaders(request.headers),
		);
		response.setHeader("Set-Cookie", cookies);
		return profile;
	}
}
