import type { Pin } from "@bluprint/shared";
import {
	Body,
	Controller,
	Delete,
	HttpCode,
	Param,
	Patch,
	Post,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../../common/problems/api-error-responses.decorator";
import { ProjectUseInterceptor } from "../../projects/project-use.interceptor";
import { PinDto, PinParamsDto } from "../dto/pins.dto";
import { UpdatePinDto } from "./dto/update-pin.dto";
import { PinChangesService } from "./pin-changes.service";

const WRITE_CHECKS =
	"Checks run in this order: the project is visible (`404 PROJECT_NOT_FOUND`), it is not delivered (`409 PROJECT_DELIVERED`), then the pin exists in it (`404 PIN_NOT_FOUND`).";

@ApiTags("Pins")
@Controller("projects/:id/pins/:pinId")
@UseInterceptors(ProjectUseInterceptor)
export class PinChangesController {
	constructor(private readonly changes: PinChangesService) {}

	@Patch()
	@ApiOperation({
		summary: "Edit a pin's title, description, room or contractor",
		description: `A manager, assistant or organization admin changes the fields sent and keeps the rest; the discipline and the position never change here. A room must belong to the pin's location (\`400 PIN_ROOM_INVALID\`), and null is refused where the location has rooms (\`400 PIN_ROOM_REQUIRED\`). A contractor must be active and serve the pin's discipline (\`409 PIN_CONTRACTOR_INVALID\`). A room or contractor equal to the current one is kept without these checks. A title, description or room that actually changes writes an edited line, and a contractor that changes writes a contractor_changed line, both in this transaction. The last write wins. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The pin after the change.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	update(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
		@Body() body: UpdatePinDto,
	): Promise<Pin> {
		return this.changes.update(session.user.id, params.id, params.pinId, body);
	}

	@Post("complete")
	@HttpCode(200)
	@ApiOperation({
		summary: "Complete a pin",
		description: `A manager, assistant or organization admin marks the pin completed, recording who and when, and writes a completed line in the same transaction. Completing a completed pin answers it unchanged and writes no line. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The completed pin.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	complete(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
	): Promise<Pin> {
		return this.changes.setStatus(
			session.user.id,
			params.id,
			params.pinId,
			"completed",
		);
	}

	@Post("reopen")
	@HttpCode(200)
	@ApiOperation({
		summary: "Reopen a completed pin",
		description: `A manager, assistant or organization admin sets the pin back to pending and clears who completed it and when, and writes a reopened line in the same transaction. Reopening a pending pin answers it unchanged and writes no line. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The pending pin.",
		type: PinDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	reopen(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
	): Promise<Pin> {
		return this.changes.setStatus(
			session.user.id,
			params.id,
			params.pinId,
			"pending",
		);
	}

	@Delete()
	@HttpCode(204)
	@ApiOperation({
		summary: "Delete a pin and its photos",
		description: `The pin's author, a manager of the project or an organization admin deletes the pin; another assistant answers \`403 FORBIDDEN\`. Its photos, thumbnails and events go with it, its number is never given again and its location still counts as used. ${WRITE_CHECKS}`,
	})
	@ApiResponse({ status: 204, description: "The pin no longer exists." })
	@ApiErrorResponses(400, 401, 403, 404, 409)
	remove(
		@Session() session: UserSession,
		@Param() params: PinParamsDto,
	): Promise<void> {
		return this.changes.remove(session.user.id, params.id, params.pinId);
	}
}
