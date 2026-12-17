import {
	MAX_TEAM_ADDITION_PEOPLE,
	MIN_PEOPLE_SEARCH_LENGTH,
	PEOPLE_SEARCH_LIMIT,
	type TeamAdditionPeople,
	type TeamAdditionProjects,
	type TeamAdditionResults,
} from "@bluprint/shared";
import { Body, Controller, Get, HttpCode, Post, Query } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { TeamAdditionPeopleQueryDto } from "./dto/team-addition-people-query.dto";
import { TeamAdditionPeopleDto } from "./dto/team-addition-people.dto";
import { TeamAdditionProjectsDto } from "./dto/team-addition-projects.dto";
import { TeamAdditionResultsDto } from "./dto/team-addition-results.dto";
import { TeamAdditionDto } from "./dto/team-addition.dto";
import { TeamAdditionsService } from "./team-additions.service";

const WHO =
	"Allowed to the organization's `admin` and to anyone who is `manager` on a project in progress; the role on the project membership decides, never the default role (RF-122). Anyone else answers `403 FORBIDDEN`, and a caller with no organization `404 ORGANIZATION_NOT_FOUND`.";

@ApiTags("Team additions")
@Controller("organization/team-additions")
export class TeamAdditionsController {
	constructor(private readonly additions: TeamAdditionsService) {}

	@Get("people")
	@ApiOperation({
		summary: "Find people of my organization to add",
		description: `Up to ${PEOPLE_SEARCH_LIMIT} people of the caller's organization whose name contains \`q\`, accents and case ignored, plus the one whose e-mail is exactly \`q\`, by name, each with their default role, which the screen preselects (RF-123). Admins come back with \`role: "admin"\`: they already reach every project, so the screen shows them but cannot add them. Nobody from another organization ever comes back. \`q\` shorter than ${MIN_PEOPLE_SEARCH_LENGTH} characters once trimmed answers \`400 VALIDATION_FAILED\`. ${WHO}`,
	})
	@ZodResponse({
		status: 200,
		description: "The people found, possibly none.",
		type: TeamAdditionPeopleDto,
	})
	@ApiErrorResponses(400, 401, 403, 404)
	searchPeople(
		@Session() session: UserSession,
		@Query() query: TeamAdditionPeopleQueryDto,
	): Promise<TeamAdditionPeople> {
		return this.additions.searchPeople(session.user.id, query);
	}

	@Get("projects")
	@ApiOperation({
		summary: "Projects I can add people to",
		description: `The projects in progress the caller may mark in Adicionar pessoas, by name: every project in progress of the organization for its \`admin\`, only the ones the caller manages for anyone else. A delivered project never appears. ${WHO}`,
	})
	@ZodResponse({
		status: 200,
		description: "The projects the caller may mark.",
		type: TeamAdditionProjectsDto,
	})
	@ApiErrorResponses(401, 403, 404)
	listProjects(@Session() session: UserSession): Promise<TeamAdditionProjects> {
		return this.additions.listProjects(session.user.id);
	}

	@Post()
	@HttpCode(200)
	@ApiOperation({
		summary: "Add people of my organization to projects",
		description: `Puts every person on every project of the batch, each with the role sent for them, recording the caller as who added them, so each project is new to that person until they open it (\`isNew\`). Everything is checked before anything is written, and any failure refuses the whole batch: a project that does not exist or that the caller cannot see answers \`404 PROJECT_NOT_FOUND\`, a delivered one \`409 PROJECT_DELIVERED\`, a person outside the caller's organization \`404 PERSON_NOT_FOUND\`, an admin \`409 PERSON_IS_ADMIN\`. A person already on a project keeps the role they have there and comes back as \`already_member\`: the batch never changes a role, so sending it again is safe. The admin may add to any project in progress as \`manager\` or \`assistant\`; anyone else only as \`assistant\` and only to projects they manage, or answers \`403 FORBIDDEN\`. Empty \`people\`, more than ${MAX_TEAM_ADDITION_PEOPLE} people, a repeated person or project, or no project answers \`400 VALIDATION_FAILED\`. ${WHO}`,
	})
	@ZodResponse({
		status: 200,
		description: "What happened to each person on each project.",
		type: TeamAdditionResultsDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	add(
		@Session() session: UserSession,
		@Body() body: TeamAdditionDto,
	): Promise<TeamAdditionResults> {
		return this.additions.add(session.user.id, body);
	}
}
