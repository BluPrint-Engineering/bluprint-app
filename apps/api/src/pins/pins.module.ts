import { Module } from "@nestjs/common";
import { DisciplinesModule } from "../disciplines/disciplines.module";
import { FilesModule } from "../files/files.module";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { PinCountsModule } from "./counts/pin-counts.module";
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
	controllers: [PinsController],
	providers: [
		PinsService,
		PinsRepository,
		PinReferencesRepository,
		PinWriteRules,
	],
})
export class PinsModule {}
