import type { PinEvent, PinEventList } from "@bluprint/shared";
import {
	Body,
	Controller,
	Get,
	Param,
	Post,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { ProjectUseInterceptor } from "../../projects/project-use.interceptor";
import { PinParamsDto } from "../dto/pins.dto";
import {
	CreatePinCommentDto,
	PinEventDto,
	PinEventListDto,
} from "./dto/pin-events.dto";
import { PinEventsService } from "./pin-events.service";

const READ_CHECKS =
	"A project invisible to the caller returns `404 PROJECT_NOT_FOUND`. A pin outside the project returns `404 PIN_NOT_FOUND`.";

@ApiTags("Pins")
@Controller("projects/:id/pins/:pinId")
@UseInterceptors(ProjectUseInterceptor)
export class PinEventsController {
	constructor(private readonly events: PinEventsService) {}

	@Post("comments")
	@ApiOperation({
		summary: "Comment on a pin",
		description: `A manager, assistant or organization admin adds a plain-text comment of 1 to 500 characters. There is no attachment. The comment does not change the pin. A delivered project rejects it with \`409 PROJECT_DELIVERED\`. ${READ_CHECKS}`,
	})
	@ZodResponse({
		status: 201,
		description: "The comment line.",
		type: PinEventDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	comment(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
		@Body() body: CreatePinCommentDto,
	): Promise<PinEvent> {
		return this.events.comment(
			session.user.id,
			params.id,
			params.pinId,
			body.text,
		);
	}

	@Get("events")
	@ApiOperation({
		summary: "List a pin's comments and history",
		description: `Lists comments and automatic lines, oldest first. Anyone who can see the project can read it, including after delivery. ${READ_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The pin's history, oldest first.",
		type: PinEventListDto,
	})
	@ApiErrorResponses(400, 401, 404)
	list(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
	): Promise<PinEventList> {
		return this.events.list(session.user.id, params.id, params.pinId);
	}
}
