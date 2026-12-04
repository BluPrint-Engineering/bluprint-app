import { Module } from "@nestjs/common";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { DisciplineBatchesController } from "./batches/discipline-batches.controller";
import { DisciplineBatchesRepository } from "./batches/discipline-batches.repository";
import { DisciplineBatchesService } from "./batches/discipline-batches.service";
import { DisciplinesController } from "./disciplines.controller";
import { DisciplinesRepository } from "./disciplines.repository";
import { DisciplinesService } from "./disciplines.service";
import { LocationDisciplinesController } from "./location-disciplines/location-disciplines.controller";
import { LocationDisciplinesRepository } from "./location-disciplines/location-disciplines.repository";
import { LocationDisciplinesService } from "./location-disciplines/location-disciplines.service";

@Module({
	imports: [ProjectsModule, UnitsModule],
	controllers: [
		DisciplinesController,
		LocationDisciplinesController,
		DisciplineBatchesController,
	],
	providers: [
		DisciplinesService,
		DisciplinesRepository,
		LocationDisciplinesService,
		LocationDisciplinesRepository,
		DisciplineBatchesService,
		DisciplineBatchesRepository,
	],
	exports: [DisciplinesService, LocationDisciplinesService],
})
export class DisciplinesModule {}
