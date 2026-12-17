import type { InvitationList } from "@bluprint/shared";
import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { InvitationListDto } from "./dto/invitation-list.dto";
import { InvitationListsService } from "./invitation-lists.service";

@ApiTags("Invitations")
@Controller("organization/invitations")
export class OrganizationInvitationsController {
	constructor(private readonly lists: InvitationListsService) {}

	@Get()
	@ApiOperation({
		summary: "My organization's pending invitations",
		description:
			"Every pending invitation of the caller's organization, newest first: within its 7 days, expired or not sent. Accepted, declined and cancelled invitations are left out. Each comes with all of its projects. Restricted to the organization's `admin`: anyone else answers `403 FORBIDDEN`, and a caller with no organization `404 ORGANIZATION_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description: "The organization's pending invitations.",
		type: InvitationListDto,
	})
	@ApiErrorResponses(401, 403, 404)
	list(@Session() session: UserSession): Promise<InvitationList> {
		return this.lists.listOrganization(session.user.id);
	}
}
