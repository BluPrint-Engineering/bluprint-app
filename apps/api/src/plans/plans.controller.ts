import type { Plan, PlanList, SavedPlans } from "@bluprint/shared";
import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	Param,
	Patch,
	Post,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { ProjectParamsDto } from "../projects/dto/project-params.dto";
import { ProjectUseInterceptor } from "../projects/project-use.interceptor";
import { LocationParamsDto } from "../structure/dto/location-params.dto";
import { CreatePlanDto } from "./dto/create-plan.dto";
import { PlanListDto } from "./dto/plan-list.dto";
import { PlanParamsDto } from "./dto/plan-params.dto";
import { PlanDto } from "./dto/plan.dto";
import { RenamePlanDto } from "./dto/rename-plan.dto";
import { SavedPlansDto } from "./dto/saved-plans.dto";
import { PlansService } from "./plans.service";

const WHO_WRITES =
	"Anyone linked to the project may write, and the admin of its organization; a project that cannot be seen answers `404 PROJECT_NOT_FOUND`, and a delivered one `409 PROJECT_DELIVERED`.";

@ApiTags("Plans")
@Controller("projects/:id")
@UseInterceptors(ProjectUseInterceptor)
export class PlansController {
	constructor(private readonly plans: PlansService) {}

	@Post("plans")
	@ApiOperation({
		summary: "Save a plan at one or more locations",
		description: `Saves one plan per location, all or nothing, sharing one image. The file must be a confirmed \`plan\` file of the project, or \`409 FILE_NOT_READY\`. The discipline is General or one with a plan of its own: a discipline that is not in the project answers \`400 DISCIPLINE_NOT_FOUND\`, one without a plan of its own \`409 DISCIPLINE_WITHOUT_PLAN\`, and one turned off at a location \`409 DISCIPLINE_NOT_APPLIED\`, with those locations in \`ids\`. Each location is a unit, floor or common area of the project, never a tower, or \`400 PLAN_LOCATION_INVALID\`, with the offending ones in \`ids\`. Where the discipline already has a current plan, that one becomes a previous revision, kept with its pins, and the new one is current. A location whose current plan already uses this file is skipped, so sending the same request again saves nothing new and answers the same plans. Saving marks each location as having received content and moves the project's last activity. ${WHO_WRITES}`,
	})
	@ZodResponse({
		status: 201,
		description: "The current plan at each location of the request.",
		type: SavedPlansDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	create(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
		@Body() body: CreatePlanDto,
	): Promise<SavedPlans> {
		return this.plans.create(session.user.id, params.id, body);
	}

	@Get("locations/:locationId/plans")
	@ApiOperation({
		summary: "A location's plans",
		description:
			"Every plan of the unit, floor or common area: the current one of each discipline and the previous revisions, with each plan's open pins (currently 0; plan counts are not implemented). A tower has none. A location that does not exist in the project answers `404 LOCATION_NOT_FOUND`. The visibility is the project's: a project that does not exist, that the caller has no membership on, or that belongs to another organization answers the same `404 PROJECT_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description: "The location's plans.",
		type: PlanListDto,
	})
	@ApiErrorResponses(400, 401, 404)
	list(
		@Session() session: UserSession,
		@Param() params: LocationParamsDto,
	): Promise<PlanList> {
		return this.plans.list(session.user.id, params.id, params.locationId);
	}

	@Patch("plans/:planId")
	@ApiOperation({
		summary: "Rename a plan",
		description: `Changes the plan's name, current or previous revision alike; nothing else changes, and the project's last activity stays. A plan that is not in the project answers \`404 PLAN_NOT_FOUND\`. ${WHO_WRITES}`,
	})
	@ZodResponse({
		status: 200,
		description: "The plan after the change.",
		type: PlanDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	rename(
		@Session() session: UserSession,
		@Param() params: PlanParamsDto,
		@Body() body: RenamePlanDto,
	): Promise<Plan> {
		return this.plans.rename(session.user.id, params.id, params.planId, body);
	}

	@Delete("plans/:planId")
	@HttpCode(204)
	@ApiOperation({
		summary: "Delete a plan with everything on it",
		description: `Deletes the plan, current or previous revision, with its pins and their photos. The image leaves storage once no other plan uses it, so a plan saved at several locations keeps its image until the last one goes; each pin photo and thumbnail leaves storage with its pin. Deleting the current plan makes the newest previous revision of the same location and discipline the current one. The location stays marked as having received content, pin numbers are never reused, and the project's last activity moves. A plan without pins is deleted by anyone who may write; a plan with pins only by a manager of the project or the admin of its organization, so an assistant gets \`403 FORBIDDEN\`. A plan that is not in the project answers \`404 PLAN_NOT_FOUND\`. ${WHO_WRITES}`,
	})
	@ApiResponse({
		status: 204,
		description: "The plan and its pins no longer exist.",
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	remove(
		@Session() session: UserSession,
		@Param() params: PlanParamsDto,
	): Promise<void> {
		return this.plans.remove(session.user.id, params.id, params.planId);
	}
}
