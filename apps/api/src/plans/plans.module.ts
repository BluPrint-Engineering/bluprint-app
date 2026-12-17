import { Module } from "@nestjs/common";
import { DisciplinesModule } from "../disciplines/disciplines.module";
import { FilesModule } from "../files/files.module";
import { PinCountsModule } from "../pins/counts/pin-counts.module";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { PlansController } from "./plans.controller";
import { PlansRepository } from "./plans.repository";
import { PlansService } from "./plans.service";

@Module({
	imports: [
		ProjectsModule,
		UnitsModule,
		FilesModule,
		DisciplinesModule,
		PinCountsModule,
	],
	controllers: [PlansController],
	providers: [PlansService, PlansRepository],
})
export class PlansModule {}
