import { Module } from "@nestjs/common";
import { DisciplinesModule } from "../disciplines/disciplines.module";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { ContractorsController } from "./contractors.controller";
import { ContractorsRepository } from "./contractors.repository";
import { ContractorsService } from "./contractors.service";

@Module({
	imports: [ProjectsModule, UnitsModule, DisciplinesModule],
	controllers: [ContractorsController],
	providers: [ContractorsService, ContractorsRepository],
})
export class ContractorsModule {}
