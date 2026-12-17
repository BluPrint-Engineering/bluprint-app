import { Module } from "@nestjs/common";
import { DisciplinesModule } from "../disciplines/disciplines.module";
import { FilesModule } from "../files/files.module";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { PinChangesController } from "./changes/pin-changes.controller";
import { PinChangesRepository } from "./changes/pin-changes.repository";
import { PinChangesService } from "./changes/pin-changes.service";
import { PinCountsModule } from "./counts/pin-counts.module";
import { PinEventsController } from "./events/pin-events.controller";
import { PinEventsRepository } from "./events/pin-events.repository";
import { PinEventsService } from "./events/pin-events.service";
import { PinReferencesRepository } from "./pin-references.repository";
import { PinWriteRules } from "./pin-write-rules";
import { PinsController } from "./pins.controller";
import { PinsRepository } from "./pins.repository";
import { PinsService } from "./pins.service";

@Module({
	imports: [
		ProjectsModule,
		UnitsModule,
		FilesModule,
		DisciplinesModule,
		PinCountsModule,
	],
	controllers: [PinsController, PinChangesController, PinEventsController],
	providers: [
		PinsService,
		PinsRepository,
		PinReferencesRepository,
		PinWriteRules,
		PinChangesService,
		PinChangesRepository,
		PinEventsService,
		PinEventsRepository,
	],
})
export class PinsModule {}
