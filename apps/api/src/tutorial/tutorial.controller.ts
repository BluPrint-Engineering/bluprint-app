import type { TutorialSeen } from "@bluprint/shared";
import { Body, Controller, Get, HttpCode, Put } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { MarkTutorialSeenDto } from "./dto/mark-tutorial-seen.dto";
import { TutorialSeenDto } from "./dto/tutorial-seen.dto";
import { TutorialService } from "./tutorial.service";

@ApiTags("Tutorial")
@Controller("me/tutorial")
export class TutorialController {
	constructor(private readonly tutorial: TutorialService) {}

	@Get()
	@ApiOperation({
		summary: "Tutorial chapters I have seen",
		description:
			"The chapters of the first-time tutorial that the signed-in person has already seen, in the order of the steps. The record belongs to the person, not to a project or a device, so another device shows the same chapters as seen.",
	})
	@ZodResponse({
		status: 200,
		description: "The chapters already seen.",
		type: TutorialSeenDto,
	})
	@ApiErrorResponses(401)
	seen(@Session() session: UserSession): Promise<TutorialSeen> {
		return this.tutorial.seen(session.user.id);
	}

	@Put()
	@HttpCode(200)
	@ApiOperation({
		summary: "Mark tutorial chapters as seen",
		description:
			"Marks the chapters as seen for the signed-in person. Idempotent: a chapter already seen keeps its first date and a repeated chapter in the list counts once. A chapter that does not exist answers `400 VALIDATION_FAILED` and marks nothing. Answers every chapter seen after the write.",
	})
	@ZodResponse({
		status: 200,
		description: "The chapters seen after the write.",
		type: TutorialSeenDto,
	})
	@ApiErrorResponses(400, 401)
	mark(
		@Session() session: UserSession,
		@Body() body: MarkTutorialSeenDto,
	): Promise<TutorialSeen> {
		return this.tutorial.mark(session.user.id, body.chapters);
	}
}
