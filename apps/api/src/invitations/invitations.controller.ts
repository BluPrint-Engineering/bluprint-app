import type { CreateInvitationsResult, Invitation } from "@bluprint/shared";
import { Body, Controller, HttpCode, Param, Post } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { CreateInvitationsResultDto } from "./dto/create-invitations-result.dto";
import { CreateInvitationsDto } from "./dto/create-invitations.dto";
import { InvitationParamsDto } from "./dto/invitation-params.dto";
import { InvitationDto } from "./dto/invitation.dto";
import { InvitationActionsService } from "./invitation-actions.service";
import { InvitationsService } from "./invitations.service";

const CALLER =
	"A caller with no organization answers `404 ORGANIZATION_NOT_FOUND`; one who is neither the admin nor the manager of a project in progress, `403 FORBIDDEN`.";

const MANAGE = `The admin acts on every invitation of the organization; a manager only on an invitation where they put a project they still manage, and any other answers \`403 FORBIDDEN\`. An invitation that does not exist or belongs to another organization answers \`404 INVITATION_NOT_FOUND\`. ${CALLER}`;

@ApiTags("Invitations")
@Controller("invitations")
export class InvitationsController {
	constructor(
		private readonly invitations: InvitationsService,
		private readonly actions: InvitationActionsService,
	) {}

	@Post()
	@HttpCode(200)
	@ApiOperation({
		summary: "Invite people by e-mail",
		description: `Invites up to 30 e-mails at once onto the same projects, each with its role, and sends each person one e-mail with every project of their invitation and a link that works once for 7 days. The admin invites any role, \`admin\` included, onto any project in progress or onto none; a manager invites only \`assistant\`, onto at least one project they manage (\`403 FORBIDDEN\` otherwise). A project that does not exist or that the caller does not see answers \`404 PROJECT_NOT_FOUND\`, and a delivered one \`409 PROJECT_DELIVERED\`. The whole request is checked before anything is saved: any refusal saves and sends nothing. An e-mail already in the organization answers \`already_member\` and creates nothing; an e-mail with a pending invitation answers \`merged\`, joining its projects, with a new link and 7 more days. Every invitation is saved first and then the e-mails go out one at a time, in the request's order; an e-mail that does not go out leaves its invitation saved as not sent (\`sent: false\`), and once the mail provider is down or not configured the rest are not attempted. An invalid or repeated e-mail, an empty request or more than 30 e-mails answer \`400 VALIDATION_FAILED\`. ${CALLER}`,
	})
	@ZodResponse({
		status: 200,
		description: "One result per e-mail, in the request's order.",
		type: CreateInvitationsResultDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	create(
		@Session() session: UserSession,
		@Body() body: CreateInvitationsDto,
	): Promise<CreateInvitationsResult> {
		return this.invitations.create(session.user.id, body);
	}

	@Post(":id/resend")
	@HttpCode(200)
	@ApiOperation({
		summary: "Resend an invitation",
		description: `Sends the invitation again with a new link and 7 more days; the old link stops working as soon as the new one is saved, before the e-mail goes out. Works on a pending invitation within its 7 days, expired, or not sent. Less than a minute after the previous send began, whether that e-mail went out or not, answers \`429 INVITATION_RESEND_TOO_SOON\` with \`retryAfterSeconds\`. An accepted, declined or cancelled invitation answers \`409 INVITATION_NOT_PENDING\`. When the e-mail does not go out the answer is \`503 EMAIL_NOT_SENT\`: the new link stays saved and the invitation shows as not sent. ${MANAGE}`,
	})
	@ZodResponse({
		status: 200,
		description: "The invitation as it was resent.",
		type: InvitationDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409, 429, 503)
	resend(
		@Session() session: UserSession,
		@Param() params: InvitationParamsDto,
	): Promise<Invitation> {
		return this.actions.resend(session.user.id, params.id);
	}

	@Post(":id/cancel")
	@HttpCode(200)
	@ApiOperation({
		summary: "Cancel an invitation",
		description: `The admin cancels the whole invitation. A manager takes off only the projects they put on it; the invitation is cancelled when no project is left, unless the admin sent it as a general invitation, which stays pending with none. The link stays as it was, so undoing brings it back. An accepted, declined or cancelled invitation answers \`409 INVITATION_NOT_PENDING\`. ${MANAGE}`,
	})
	@ZodResponse({
		status: 200,
		description:
			"The invitation as it ended up, with the projects still on it.",
		type: InvitationDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	cancel(
		@Session() session: UserSession,
		@Param() params: InvitationParamsDto,
	): Promise<Invitation> {
		return this.actions.cancel(session.user.id, params.id);
	}

	@Post(":id/undo-cancel")
	@HttpCode(200)
	@ApiOperation({
		summary: "Undo cancelling an invitation",
		description: `Brings back what the caller cancelled, with the same link and expiry: the admin's whole invitation, or a manager's projects, and the invitation itself when that manager's cancellation had cancelled it. Nobody undoes someone else's cancellation: when nothing on the invitation was cancelled by the caller, or someone else cancelled the invitation, the answer is \`409 INVITATION_NOT_CANCELLED\`. Bringing back a cancelled invitation while another one for the same e-mail is pending answers \`409 INVITATION_ALREADY_PENDING\`. An invitation that does not exist or belongs to another organization answers \`404 INVITATION_NOT_FOUND\`. ${CALLER}`,
	})
	@ZodResponse({
		status: 200,
		description: "The invitation as it ended up, with the projects on it.",
		type: InvitationDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	undoCancel(
		@Session() session: UserSession,
		@Param() params: InvitationParamsDto,
	): Promise<Invitation> {
		return this.actions.undoCancel(session.user.id, params.id);
	}
}
