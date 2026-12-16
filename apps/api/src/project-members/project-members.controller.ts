import type { ProjectTeam, TeamMember } from "@bluprint/shared";
import {
	Body,
	Controller,
	Delete,
	Get,
	HttpCode,
	Param,
	Put,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { ProjectParamsDto } from "../projects/dto/project-params.dto";
import { ProjectUseInterceptor } from "../projects/project-use.interceptor";
import { ProjectTeamDto } from "./dto/project-team.dto";
import { SetTeamRoleDto } from "./dto/set-team-role.dto";
import { TeamMemberParamsDto } from "./dto/team-member-params.dto";
import { TeamMemberDto } from "./dto/team-member.dto";
import { ProjectMembersService } from "./project-members.service";

const VISIBILITY =
	"A project that does not exist, that the caller has no membership on, or that belongs to another organization answers `404 PROJECT_NOT_FOUND`.";

const WRITE_CHECKS =
	"Checks run in this order: the project is visible (`404 PROJECT_NOT_FOUND`), the caller's role allows the action (`403 FORBIDDEN`), the project is not delivered (`409 PROJECT_DELIVERED`, the team of a delivered project is read-only), then the person: someone outside the caller's organization answers `404 PERSON_NOT_FOUND`, and an admin of the organization, who already reaches every project, `409 PERSON_IS_ADMIN`.";

@ApiTags("Team")
@Controller("projects/:id/team")
@UseInterceptors(ProjectUseInterceptor)
export class ProjectMembersController {
	constructor(private readonly team: ProjectMembersService) {}

	@Get()
	@ApiOperation({
		summary: "A project's team",
		description: `Everyone on the project (*equipe da obra*) with their effective role, managers first and then assistants, each group by name, and every admin of the organization apart in \`admins\`, by name: an admin holds no project membership and reaches every project. Anyone who sees the project may list it, a delivered one included. ${VISIBILITY}`,
	})
	@ZodResponse({
		status: 200,
		description: "The project's team.",
		type: ProjectTeamDto,
	})
	@ApiErrorResponses(400, 401, 404)
	list(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
	): Promise<ProjectTeam> {
		return this.team.list(session.user.id, params.id);
	}

	@Put(":userId")
	@ApiOperation({
		summary: "Put a person on the team with a role",
		description: `Gives a person of the organization the role on this project: creates the membership when there is none and otherwise changes only its role, so repeating the request answers the same. It is also how a removal is undone. The admin of the organization sets either role on anyone; a manager of the project sets only \`assistant\`, and never on someone who is a manager of the project today (\`403 FORBIDDEN\`); an assistant changes nothing. A role other than \`manager\` or \`assistant\` answers \`400 VALIDATION_FAILED\`. Of two changes at once, the last one written stays. ${WRITE_CHECKS}`,
	})
	@ZodResponse({
		status: 200,
		description: "The person with the role they now have on the project.",
		type: TeamMemberDto,
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	setRole(
		@Session() session: UserSession,
		@Param() params: TeamMemberParamsDto,
		@Body() body: SetTeamRoleDto,
	): Promise<TeamMember> {
		return this.team.setRole(session.user.id, params.id, params.userId, body);
	}

	@Delete(":userId")
	@HttpCode(204)
	@ApiOperation({
		summary: "Take a person off the team",
		description: `Deletes the person's membership on this project; their recent use of it stays. The admin of the organization takes off anyone; a manager of the project takes off only assistants, so a manager never takes themself off (\`403 FORBIDDEN\`); an assistant takes off no one. The last manager may be taken off: the project then has no manager, and the admin still looks after it. Someone who is not on the team answers \`404 TEAM_MEMBER_NOT_FOUND\`. ${WRITE_CHECKS}`,
	})
	@ApiResponse({
		status: 204,
		description: "The person is no longer on the project's team.",
	})
	@ApiErrorResponses(400, 401, 403, 404, 409)
	remove(
		@Session() session: UserSession,
		@Param() params: TeamMemberParamsDto,
	): Promise<void> {
		return this.team.remove(session.user.id, params.id, params.userId);
	}
}
