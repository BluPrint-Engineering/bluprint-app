import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { ProjectMembersController } from "./project-members.controller";
import { ProjectMembersRepository } from "./project-members.repository";
import { ProjectMembersService } from "./project-members.service";

@Module({
	imports: [ProjectsModule, UnitsModule],
	controllers: [ProjectMembersController],
	providers: [ProjectMembersService, ProjectMembersRepository],
})
export class ProjectMembersModule {}
