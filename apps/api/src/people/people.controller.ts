import type { Person, PersonList } from "@bluprint/shared";
import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	Param,
	Patch,
} from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { PersonListDto } from "./dto/person-list.dto";
import { PersonParamsDto } from "./dto/person-params.dto";
import { PersonDto } from "./dto/person.dto";
import { UpdatePersonDto } from "./dto/update-person.dto";
import { PeopleService } from "./people.service";

const WHO =
	"Restricted to the organization's `admin`: a manager, an assistant, or a caller with no organization, such as a platform admin, answers `403 FORBIDDEN`.";

const NO_SUCH_PERSON =
	"A person who does not exist or belongs to another organization answers `404 PERSON_NOT_FOUND`.";

@ApiTags("People")
@Controller("organization/people")
export class PeopleController {
	constructor(private readonly people: PeopleService) {}

	@Get()
	@ApiOperation({
		summary: "My organization's people",
		description: `Everyone in the caller's organization, by name, with their default role and the projects they are a member of, by name, delivered ones included; an admin's projects are always empty, since an admin holds no project membership (ADR 0067). One response, no pages: the screen searches it on the device. ${WHO}`,
	})
	@ZodResponse({
		status: 200,
		description: "The organization's people.",
		type: PersonListDto,
	})
	@ApiErrorResponses(401, 403)
	list(@Session() session: UserSession): Promise<PersonList> {
		return this.people.list(session.user.id);
	}

	@Get(":userId")
	@ApiOperation({
		summary: "A person of my organization",
		description: `The person's name, e-mail and default role, and the projects they are a member of, by name, delivered ones included, each with the person's role on it and the project's status. ${WHO} ${NO_SUCH_PERSON}`,
	})
	@ZodResponse({ status: 200, description: "The person.", type: PersonDto })
	@ApiErrorResponses(401, 403, 404)
	find(
		@Session() session: UserSession,
		@Param() params: PersonParamsDto,
	): Promise<Person> {
		return this.people.find(session.user.id, params.userId);
	}

	@Patch(":userId")
	@ApiOperation({
		summary: "Change a person's default role, or make them admin",
		description: `\`manager\` or \`assistant\` changes only the default role: the person's role on each project stays as it is (RF-124). \`admin\` makes the person an admin of the organization and ends their project memberships in the same transaction, since an admin reaches every project through the organization (ADR 0067); an organization may have several admins (RF-117). A person who is already an admin answers \`409 PERSON_IS_ADMIN\`: there is no way back from admin here. A role outside the list answers \`400 VALIDATION_FAILED\`. ${WHO} ${NO_SUCH_PERSON}`,
	})
	@ZodResponse({
		status: 200,
		description: "The person after the change.",
		type: PersonDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	changeRole(
		@Session() session: UserSession,
		@Param() params: PersonParamsDto,
		@Body() body: UpdatePersonDto,
	): Promise<Person> {
		return this.people.changeRole(session.user.id, params.userId, body);
	}

	@Delete(":userId")
	@HttpCode(204)
	@ApiOperation({
		summary: "Remove a person from my organization",
		description: `Ends, in one transaction, the person's project memberships, their organization membership and every session of theirs; delivered projects included. The account and everything the person recorded stay, and they may join another organization later (ADR 0054). A signed-in device keeps its session cookie cache for up to 5 minutes (ADR 0077), and meanwhile the organization and its projects already answer \`404\`. Invitations the person sent stay valid. An admin may remove another admin but not themself, which answers \`409 CANNOT_REMOVE_SELF\`, so the organization always keeps an admin. The caller's own membership is locked and checked inside the transaction: of two admins removing each other at once, one is refused with \`403\`. ${WHO} ${NO_SUCH_PERSON}`,
	})
	@ApiResponse({ status: 204, description: "The person was removed." })
	@ApiErrorResponses(401, 403, 404, 409)
	remove(
		@Session() session: UserSession,
		@Param() params: PersonParamsDto,
	): Promise<void> {
		return this.people.remove(session.user.id, params.userId);
	}
}
