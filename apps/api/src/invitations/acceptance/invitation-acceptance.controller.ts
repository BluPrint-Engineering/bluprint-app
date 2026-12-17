import type { InvitationLookup } from "@bluprint/shared";
import {
	Body,
	Controller,
	HttpCode,
	Param,
	Post,
	Res,
	UseGuards,
} from "@nestjs/common";
import {
	ApiOperation,
	ApiResponse,
	ApiSecurity,
	ApiTags,
} from "@nestjs/swagger";
import {
	AllowAnonymous,
	Session,
	type UserSession,
} from "@thallesp/nestjs-better-auth";
import type { Response } from "express";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { InvitationParamsDto } from "../dto/invitation-params.dto";
import { InvitationLookupRequestDto } from "./dto/invitation-lookup-request.dto";
import { InvitationLookupDto } from "./dto/invitation-lookup.dto";
import { InvitationSignUpDto } from "./dto/invitation-sign-up.dto";
import { InvitationAcceptanceService } from "./invitation-acceptance.service";
import { InvitationSignUpService } from "./invitation-sign-up.service";
import { SameOriginGuard } from "./same-origin.guard";

const JOINS =
	"The person joins the organization with the invitation's role, and every project still on the invitation and in progress with that project's role; an `admin` invitation joins no project, since the admin reaches every project.";

const MINE =
	"An invitation that does not exist or went to another e-mail than the session's answers `404 INVITATION_NOT_FOUND`; one that is not open (expired, accepted, declined or cancelled), `409 INVITATION_NOT_OPEN`.";

@ApiTags("Invitations")
@Controller("invitations")
export class InvitationAcceptanceController {
	constructor(
		private readonly acceptance: InvitationAcceptanceService,
		private readonly signUps: InvitationSignUpService,
	) {}

	@Post("lookup")
	@AllowAnonymous()
	@ApiSecurity({})
	@HttpCode(200)
	@ApiOperation({
		summary: "Open an invitation link",
		description:
			"Reads what an invitation link leads to without spending it; anyone holding the link may open it, signed in or not. The token goes in the body, never in the address, so it stays out of request logs. `state` is `open` for a pending invitation within its 7 days; `expired` past them, for an unknown link and for a link a Resend replaced; `used` once accepted; `cancelled` once cancelled or declined. `invitedBy` names who last sent it, `null` for an unknown link. Only an `open` link brings `invitation`, whose `hasAccount` tells the screen to offer creating the account or signing in, and `viewer`, which compares the session, if any, with the invited e-mail. A missing or empty token answers `400 VALIDATION_FAILED`.",
	})
	@ZodResponse({
		status: 200,
		description: "What the link leads to.",
		type: InvitationLookupDto,
	})
	@ApiErrorResponses(400)
	lookup(
		@Session() session: UserSession | null,
		@Body() body: InvitationLookupRequestDto,
	): Promise<InvitationLookup> {
		return this.acceptance.lookup(body.token, session?.user ?? null);
	}

	@Post("sign-up")
	@AllowAnonymous()
	@ApiSecurity({})
	@UseGuards(SameOriginGuard)
	@HttpCode(204)
	@ApiOperation({
		summary: "Create the account from an invitation",
		description: `Creates the account of the invited e-mail, accepts the invitation and signs the person in, in one request. Opening the link proves the e-mail, so the account is born with \`emailVerified\` true and there is no confirmation step. ${JOINS} No organization or license is created. An invitation that is not open, or a link a Resend replaced, answers \`409 INVITATION_NOT_OPEN\`; an e-mail that already has an account, \`409 ACCOUNT_ALREADY_EXISTS\`, which is also what the second of two identical requests gets. A password outside the policy answers \`400\` with \`PASSWORD_TOO_SHORT\`, \`PASSWORD_TOO_LONG\`, \`PASSWORD_TOO_GUESSABLE\` or \`PASSWORD_COMPROMISED\` (docs/adr/0052-password-policy.md); a name under 3 characters or a malformed body, \`400 VALIDATION_FAILED\`. A request sent from another site than the app's, by its \`Origin\` or a \`Sec-Fetch-Site\` of \`cross-site\`, answers \`403 INVALID_ORIGIN\`, so no other site can sign a browser in to an account it created. Every refusal leaves the invitation open. When the invitation changes between its check and the acceptance, the new account is deleted and the answer is \`409 INVITATION_NOT_OPEN\`. While the breach check cannot reach Have I Been Pwned the answer is \`500\` and no account is created.`,
	})
	@ApiResponse({
		status: 204,
		description:
			"The account exists, the invitation is accepted and the session cookies are set.",
		headers: {
			"Set-Cookie": {
				description: "The new session, as Better Auth's sign-in sets it.",
				schema: { type: "string" },
			},
		},
	})
	@ApiErrorResponses(400, 403, 409)
	async signUp(
		@Body() body: InvitationSignUpDto,
		@Res({ passthrough: true }) response: Response,
	): Promise<void> {
		response.setHeader("Set-Cookie", await this.signUps.signUp(body));
	}

	@Post(":id/accept")
	@HttpCode(204)
	@ApiOperation({
		summary: "Accept an invitation",
		description: `Accepts an invitation to the signed-in person's e-mail. ${JOINS} Checks run in this order: ${MINE} Then an account that already belongs to an organization answers \`409 ALREADY_IN_ORGANIZATION\`.`,
	})
	@ApiResponse({
		status: 204,
		description: "The person is in the organization and its projects.",
	})
	@ApiErrorResponses(400, 401, 404, 409)
	accept(
		@Session() session: UserSession,
		@Param() params: InvitationParamsDto,
	): Promise<void> {
		return this.acceptance.accept(session.user, params.id);
	}

	@Post(":id/decline")
	@HttpCode(204)
	@ApiOperation({
		summary: "Decline an invitation",
		description: `Declines an invitation to the signed-in person's e-mail; its link then reads as \`cancelled\`. Belonging to an organization does not matter here. ${MINE}`,
	})
	@ApiResponse({ status: 204, description: "The invitation is declined." })
	@ApiErrorResponses(400, 401, 404, 409)
	decline(
		@Session() session: UserSession,
		@Param() params: InvitationParamsDto,
	): Promise<void> {
		return this.acceptance.decline(session.user, params.id);
	}
}
