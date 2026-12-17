import type { Contractor, ContractorList } from "@bluprint/shared";
import {
	Body,
	Controller,
	Get,
	HttpCode,
	Param,
	Patch,
	Post,
	UseInterceptors,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Session, type UserSession } from "@thallesp/nestjs-better-auth";
import { ZodResponse } from "nestjs-zod";
import { ApiErrorResponses } from "../common/problems/api-error-responses.decorator";
import { ProjectParamsDto } from "../projects/dto/project-params.dto";
import { ProjectUseInterceptor } from "../projects/project-use.interceptor";
import { ContractorsService } from "./contractors.service";
import { ContractorListDto } from "./dto/contractor-list.dto";
import { ContractorParamsDto } from "./dto/contractor-params.dto";
import { ContractorDto } from "./dto/contractor.dto";
import { CreateContractorDto } from "./dto/create-contractor.dto";
import { UpdateContractorDto } from "./dto/update-contractor.dto";

const WHO_WRITES =
	"Anyone linked to the project may write, and the admin of its organization; a project that cannot be seen answers `404 PROJECT_NOT_FOUND`, and a delivered one `409 PROJECT_DELIVERED`.";

const NO_SUCH_CONTRACTOR =
	"A contractor that is not in the project answers `404 CONTRACTOR_NOT_FOUND`.";

@ApiTags("Contractors")
@Controller("projects/:id/contractors")
@UseInterceptors(ProjectUseInterceptor)
export class ContractorsController {
	constructor(private readonly contractors: ContractorsService) {}

	@Get()
	@ApiOperation({
		summary: "A project's contractors",
		description:
			"Every contractor (*empresa executora*) of the project, deactivated ones included: active first, each group by name, with the disciplines it serves and its open pins (currently 0; contractor counts are not implemented). The visibility is the project's: a project that does not exist, that the caller has no membership on, or that belongs to another organization answers the same `404 PROJECT_NOT_FOUND`.",
	})
	@ZodResponse({
		status: 200,
		description: "The project's contractors.",
		type: ContractorListDto,
	})
	@ApiErrorResponses(400, 401, 404)
	list(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
	): Promise<ContractorList> {
		return this.contractors.list(session.user.id, params.id);
	}

	@Post()
	@ApiOperation({
		summary: "Create a contractor",
		description: `Creates an active contractor with no discipline; disciplines are set with the edit route. A name already in use in the project, ignoring accents, case and repeated spaces, answers \`409 CONTRACTOR_NAME_TAKEN\`. ${WHO_WRITES}`,
	})
	@ZodResponse({
		status: 201,
		description: "The contractor.",
		type: ContractorDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	create(
		@Session() session: UserSession,
		@Param() params: ProjectParamsDto,
		@Body() body: CreateContractorDto,
	): Promise<Contractor> {
		return this.contractors.create(session.user.id, params.id, body);
	}

	@Patch(":contractorId")
	@ApiOperation({
		summary: "Rename a contractor or change its disciplines",
		description: `Changes the name, the disciplines or both. \`disciplineIds\` is the whole set and replaces the current one; General, or a discipline that is not in the project, answers \`409 DISCIPLINE_IS_GENERAL\` or \`400 DISCIPLINE_NOT_FOUND\`. A name taken by another contractor answers \`409 CONTRACTOR_NAME_TAKEN\`. ${WHO_WRITES} ${NO_SUCH_CONTRACTOR}`,
	})
	@ZodResponse({
		status: 200,
		description: "The contractor after the change.",
		type: ContractorDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	update(
		@Session() session: UserSession,
		@Param() params: ContractorParamsDto,
		@Body() body: UpdateContractorDto,
	): Promise<Contractor> {
		return this.contractors.update(
			session.user.id,
			params.id,
			params.contractorId,
			body,
		);
	}

	@Post(":contractorId/deactivate")
	@HttpCode(200)
	@ApiOperation({
		summary: "Deactivate a contractor",
		description: `Takes the contractor out of the choice for new pins; the pins it already has stay with it. Records who did it and when. Deactivating a deactivated contractor changes nothing. ${WHO_WRITES} ${NO_SUCH_CONTRACTOR}`,
	})
	@ZodResponse({
		status: 200,
		description: "The deactivated contractor.",
		type: ContractorDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	deactivate(
		@Session() session: UserSession,
		@Param() params: ContractorParamsDto,
	): Promise<Contractor> {
		return this.contractors.deactivate(
			session.user.id,
			params.id,
			params.contractorId,
		);
	}

	@Post(":contractorId/reactivate")
	@HttpCode(200)
	@ApiOperation({
		summary: "Reactivate a contractor",
		description: `Puts a deactivated contractor back in the choice for new pins and clears who deactivated it. Reactivating an active contractor changes nothing. ${WHO_WRITES} ${NO_SUCH_CONTRACTOR}`,
	})
	@ZodResponse({
		status: 200,
		description: "The reactivated contractor.",
		type: ContractorDto,
	})
	@ApiErrorResponses(400, 401, 404, 409)
	reactivate(
		@Session() session: UserSession,
		@Param() params: ContractorParamsDto,
	): Promise<Contractor> {
		return this.contractors.reactivate(
			session.user.id,
			params.id,
			params.contractorId,
		);
	}
}
