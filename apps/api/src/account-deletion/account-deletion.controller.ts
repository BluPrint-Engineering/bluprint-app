import { Body, Controller, HttpCode, Post, Req, Res } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { fromNodeHeaders } from "better-auth/node";
import type { Request, Response } from "express";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { AccountDeletionService } from "./account-deletion.service";
import { DeleteAccountDto } from "./dto/delete-account.dto";

@ApiTags("Account")
@Controller("me/deletion")
export class AccountDeletionController {
	constructor(private readonly deletion: AccountDeletionService) {}

	@Post()
	@HttpCode(204)
	@ApiOperation({
		summary: "Delete my account",
		description:
			"Deletes the caller's own account at once, with no period to undo it (RF-148): name, e-mail, password, sessions, memberships of the organization and of its projects, and the invitations the person sent that were still pending go away. Pins, comments, plans and reports stay, with no author. The response ends the session on this device; another device keeps its cookie cache for up to 5 minutes (ADR 0077) and meanwhile reaches no project. Checks run in this order: a platform admin answers `403 FORBIDDEN`; 5 wrong passwords of the account in 1 minute answer `429 TOO_MANY_REQUESTS` without checking the password until the minute passes; a wrong password answers `400 INVALID_PASSWORD`; the only admin of the organization answers `409 ONLY_ADMIN` and must make someone else admin first (RF-117). A body outside the format answers `400 VALIDATION_FAILED`.",
	})
	@ApiResponse({
		status: 204,
		description:
			"The account is deleted and the session cookies are cleared. No body.",
	})
	@ApiErrorResponses(400, 401, 403, 409, 429)
	async delete(
		@Session() session: UserSession,
		@Body() body: DeleteAccountDto,
		@Req() request: Request,
		@Res({ passthrough: true }) response: Response,
	): Promise<void> {
		const cookies = await this.deletion.delete(
			session.user.id,
			body.password,
			fromNodeHeaders(request.headers),
		);
		response.setHeader("Set-Cookie", cookies);
	}
}
