import type { NewProjectList } from "@bluprint/shared";
import { Controller, Get, HttpCode, Post } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { NewProjectListDto } from "./dto/new-project-list.dto";
import { NewProjectsService } from "./new-projects.service";

@ApiTags("Projects")
@Controller("me/new-projects")
export class NewProjectsController {
	constructor(private readonly newProjects: NewProjectsService) {}

	@Get()
	@ApiOperation({
		summary: "My new projects for the notice",
		description:
			"The projects someone added the caller to through Adicionar pessoas that the caller has not opened since and whose notice they have not closed, each with the name of who added them, the most recently added first. It is what the one notice above the project list shows: empty means no notice. A project is new from the moment it is added until the caller opens it (`isNew` on the project); closing the notice takes it off this list but not off `isNew`, and a project added after the notice was closed brings the notice back with that project alone. Any signed-in account may ask; one with no organization gets an empty list.",
	})
	@ZodResponse({
		status: 200,
		description: "The new projects the notice shows, possibly empty.",
		type: NewProjectListDto,
	})
	@ApiErrorResponses(401)
	list(@Session() session: UserSession): Promise<NewProjectList> {
		return this.newProjects.list(session.user.id);
	}

	@Post("dismiss")
	@HttpCode(204)
	@ApiOperation({
		summary: "Close the new projects notice",
		description:
			"Closes the notice for every project it lists now, so `GET /api/me/new-projects` answers empty until someone adds the caller to another project. The projects stay new (`isNew`) until the caller opens them. Repeating it changes nothing. Any signed-in account may call it.",
	})
	@ApiResponse({ status: 204, description: "The notice was closed." })
	@ApiErrorResponses(401)
	dismiss(@Session() session: UserSession): Promise<void> {
		return this.newProjects.dismiss(session.user.id);
	}
}
