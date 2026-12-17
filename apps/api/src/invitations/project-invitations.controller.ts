import type { InvitationList } from "@bluprint/shared";
import { Controller, Get, Param } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { ProjectParamsDto } from "../projects/dto/project-params.dto";
import { InvitationListDto } from "./dto/invitation-list.dto";
import { InvitationListsService } from "./invitation-lists.service";

@ApiTags("Invitations")
@Controller("projects/:id/invitations")
export class ProjectInvitationsController {
	constructor(private readonly lists: InvitationListsService) {}

	@Get()
	@ApiOperation({
		summary: "A project's pending invitations",
		description:
			"The pending invitations that hold this project, newest first, each with only this project in `projects`. An admin invitation and a general invitation with no project show only in the organization's list. A delivered project answers an empty list: accepting skips it and its team is read-only. The admin and the project's managers may list it; an assistant answers `403 FORBIDDEN`. A project that does not exist, that the caller has no membership on, or that belongs to another organization answers `404 PROJECT_NOT_FOUND`, and a caller with no organization `404 ORGANIZATION_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description: "The project's pending invitations.",
		type: InvitationListDto,
	})
	@ApiErrorResponses(400, 401, 403, 404)
	list(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
	): Promise<InvitationList> {
		return this.lists.listProject(session.user.id, params.id);
	}
}
