import type { Pin, PinList } from "@bluprint/shared";
import {
	Body,
	Controller,
	Get,
	HttpCode,
	Param,
	Post,
	Query,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { PlanParamsDto } from "../plans/dto/plan-params.dto";
import { ProjectParamsDto } from "../projects/dto/project-params.dto";
import { ProjectUseInterceptor } from "../projects/project-use.interceptor";
import {
	CreatePinDto,
	MovePinDto,
	PinDto,
	PinListDto,
	PinListQueryDto,
	PinParamsDto,
} from "./dto/pins.dto";
import { PinsService } from "./pins.service";

@ApiTags("Pins")
@Controller("projects/:id")
@UseInterceptors(ProjectUseInterceptor)
export class PinsController {
	constructor(private readonly pins: PinsService) {}

	@Post("pins")
	@ApiOperation({
		summary: "Create a pin with photos",
		description:
			"A manager, assistant or organization admin can create a pin on a current plan of an active project. A repeat with the same valid pin id in the project returns the existing pin without writes; an id used in a different project returns `409 PIN_ID_TAKEN`. The General plan requires a specific discipline, and a discipline plan inherits its discipline. The plan's location determines the pin's location and number. Every photo and thumbnail must be confirmed in the project. `409 FILE_NOT_READY` gives the refused file ids in `ids`, checking photos before thumbnails. A delivered project rejects the request with `409 PROJECT_DELIVERED`.",
	})
	@ZodResponse({
		status: 201,
		description: "The created or existing pin, with photos.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	create(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
		@Body() body: CreatePinDto,
	): Promise<Pin> {
		return this.pins.create(session.user.id, params.id, body);
	}

	@Post("pins/:pinId/move")
	@HttpCode(200)
	@ApiOperation({
		summary: "Move a pin to another plan or point",
		description:
			"A manager, assistant or organization admin moves a pin to the General plan or a plan of the pin's own discipline, current or a previous revision, at the same location. Number, photos, text, author, discipline and the created and completed dates stay. The point is stored to 6 decimal places. Sending the current plan and a point that rounds to the stored one answers the pin and writes nothing. A move that changes the plan or the point writes a moved line in the same transaction. Another discipline or another location answers `409 PIN_MOVE_INVALID`. A project invisible to the caller returns `404 PROJECT_NOT_FOUND`; a missing pin `404 PIN_NOT_FOUND`; a plan outside the project `404 PLAN_NOT_FOUND`. A delivered project rejects the request with `409 PROJECT_DELIVERED`.",
	})
	@ZodResponse({
		status: 200,
		description: "The pin on its destination plan and point.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	move(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
		@Body() body: MovePinDto,
	): Promise<Pin> {
		return this.pins.move(session.user.id, params.id, params.pinId, body);
	}

	@Get("plans/:planId/pins")
	@ApiOperation({
		summary: "List pins on a plan",
		description:
			"Lists pins on this plan, including a previous revision. The default is pending pins; use `status=all` to include completed pins. A project invisible to the caller returns `404 PROJECT_NOT_FOUND`; a plan outside the project returns `404 PLAN_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description: "Pins on the plan, in number order.",
		type: PinListDto,
	})
	@ApiErrorResponses(400, 401, 404)
	list(
		@Session() session: UserSession,
		@Param() params: PlanParamsDto,
		@Query() query: PinListQueryDto,
	): Promise<PinList> {
		return this.pins.list(session.user.id, params.id, params.planId, query);
	}

	@Get("pins/:pinId")
	@ApiOperation({
		summary: "Read a pin and its photos",
		description:
			"Reads the pin, its attribution and ordered photos. A project invisible to the caller returns `404 PROJECT_NOT_FOUND`; a pin outside the project returns `404 PIN_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description: "The pin and its ordered photos.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404)
	read(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
	): Promise<Pin> {
		return this.pins.read(session.user.id, params.id, params.pinId);
	}
}
