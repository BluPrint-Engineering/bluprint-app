import { Module } from "@nestjs/common";
import { ProjectsModule } from "../../projects/projects.module";
import { PinCountsController } from "./pin-counts.controller";
import { PinCountsRepository } from "./pin-counts.repository";
import { PinCountsService } from "./pin-counts.service";

@Module({
	imports: [ProjectsModule],
	controllers: [PinCountsController],
	providers: [PinCountsService, PinCountsRepository],
	exports: [PinCountsRepository],
})
export class PinCountsModule {}
