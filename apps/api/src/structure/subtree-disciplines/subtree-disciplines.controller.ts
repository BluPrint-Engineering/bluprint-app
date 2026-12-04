import type { SubtreeDisciplines } from "@bluprint/shared";
import { Controller, Get, Param, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { ProjectUseInterceptor } from "../../projects/project-use.interceptor";
import { LocationParamsDto } from "../dto/location-params.dto";
import { SubtreeDisciplinesDto } from "./dto/subtree-disciplines.dto";
import { SubtreeDisciplinesService } from "./subtree-disciplines.service";

@ApiTags("Structure")
@Controller("projects/:id")
@UseInterceptors(ProjectUseInterceptor)
export class SubtreeDisciplinesController {
	constructor(private readonly subtreeDisciplines: SubtreeDisciplinesService) {}

	@Get("locations/:locationId/subtree-disciplines")
	@ApiOperation({
		summary: "Where each discipline applies below a location",
		description:
			"Every discipline of the project except General, each with the units and common areas where it applies among those at or below the location: for a tower, the units and common areas of its floors and the tower's own common areas; for a floor, its units and common areas; for a unit or a common area, itself; the same locations a batch on that tower or floor reaches. What applies is resolved as in the read of each location: the exception stored there, otherwise the discipline's default. This is what the batch dialog reads to show, for each discipline, whether it applies at all, none or some of the locations it is about to change. The project's visibility applies first: `404 PROJECT_NOT_FOUND` for a project the caller cannot see. A location that does not exist, or that belongs to another project, answers `404 LOCATION_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description:
			"Each discipline with the units and common areas where it applies.",
		type: SubtreeDisciplinesDto,
	})
	@ApiErrorResponses(400, 401, 404)
	read(
		@Session() session: UserSession,
		@Param() params: LocationParamsDto,
	): Promise<SubtreeDisciplines> {
		return this.subtreeDisciplines.read(
			session.user.id,
			params.id,
			params.locationId,
		);
	}
}
