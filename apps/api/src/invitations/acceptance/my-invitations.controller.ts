import type { MyInvitationList } from "@bluprint/shared";
import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { MyInvitationListDto } from "./dto/my-invitation-list.dto";
import { InvitationAcceptanceService } from "./invitation-acceptance.service";

@ApiTags("Invitations")
@Controller("me/invitations")
export class MyInvitationsController {
	constructor(private readonly acceptance: InvitationAcceptanceService) {}

	@Get()
	@ApiOperation({
		summary: "My open invitations",
		description:
			"The open invitations to the signed-in person's e-mail, newest first, each with who last sent it and the projects accepting joins. An account that already belongs to an organization gets an empty list, since it cannot accept.",
	})
	@ZodResponse({
		status: 200,
		description: "The open invitations to the session's e-mail.",
		type: MyInvitationListDto,
	})
	@ApiErrorResponses(401)
	list(@Session() session: UserSession): Promise<MyInvitationList> {
		return this.acceptance.listMine(session.user);
	}
}
