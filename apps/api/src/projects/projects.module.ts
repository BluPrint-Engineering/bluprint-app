import { Module } from "@nestjs/common";
import { MembersModule } from "../members/members.module";
import { UnitsModule } from "../units/units.module";
import { NewProjectsController } from "./new-projects/new-projects.controller";
import { NewProjectsRepository } from "./new-projects/new-projects.repository";
import { NewProjectsService } from "./new-projects/new-projects.service";
import { ProjectsController } from "./projects.controller";
import { ProjectsRepository } from "./projects.repository";
import { ProjectsService } from "./projects.service";

@Module({
	imports: [MembersModule, UnitsModule],
	controllers: [ProjectsController, NewProjectsController],
	providers: [
		ProjectsService,
		ProjectsRepository,
		NewProjectsService,
		NewProjectsRepository,
	],
	exports: [ProjectsService, ProjectsRepository],
})
export class ProjectsModule {}
