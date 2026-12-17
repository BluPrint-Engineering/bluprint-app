import type {
	DisciplinePendingCounts,
	LocationPendingCounts,
} from "@bluprint/shared";
import { Controller, Get, Param, UseInterceptors } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { ProjectParamsDto } from "../../projects/dto/project-params.dto";
import { ProjectUseInterceptor } from "../../projects/project-use.interceptor";
import { LocationParamsDto } from "../../structure/dto/location-params.dto";
import {
	DisciplinePendingCountsDto,
	LocationPendingCountsDto,
} from "./dto/pin-counts.dto";
import { PinCountsService } from "./pin-counts.service";

const WHO_READS =
	"Anyone linked to the project may read, and the admin of its organization. A project that cannot be seen answers `404 PROJECT_NOT_FOUND`. A delivered project still answers.";

@ApiTags("Pins")
@Controller("projects/:id")
@UseInterceptors(ProjectUseInterceptor)
export class PinCountsController {
	constructor(private readonly counts: PinCountsService) {}

	@Get("pending-pins")
	@ApiOperation({
		summary: "Pending pins by location",
		description: `Pending pins of the project, grouped by location, for the facade. One query covers every unit, floor and common area. A location with no pending pin is omitted. ${WHO_READS}`,
	})
	@ZodResponse({
		status: 200,
		description: "Locations that have pending pins.",
		type: LocationPendingCountsDto,
	})
	@ApiErrorResponses(400, 401, 404)
	byLocation(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
	): Promise<LocationPendingCounts> {
		return this.counts.byLocation(session.user.id, params.id);
	}

	@Get("locations/:locationId/pending-pins")
	@ApiOperation({
		summary: "Pending pins by discipline",
		description: `Pending pins at one location, grouped by the discipline recorded on the pin. The sum includes the location's own plan, the General plan and previous revisions. A completed pin is not included, and a discipline with none is omitted. A location that does not exist in the project answers \`404 LOCATION_NOT_FOUND\`. ${WHO_READS}`,
	})
	@ZodResponse({
		status: 200,
		description: "Disciplines that have pending pins at the location.",
		type: DisciplinePendingCountsDto,
	})
	@ApiErrorResponses(400, 401, 404)
	byDiscipline(
		@Session() session: UserSession,
		@Param() params: LocationParamsDto,
	): Promise<DisciplinePendingCounts> {
		return this.counts.byDiscipline(
			session.user.id,
			params.id,
			params.locationId,
		);
	}
}
