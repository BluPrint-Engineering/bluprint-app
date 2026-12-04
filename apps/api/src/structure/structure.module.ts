import { Module } from "@nestjs/common";
import { DisciplinesModule } from "../disciplines/disciplines.module";
import { ProjectsModule } from "../projects/projects.module";
import { UnitsModule } from "../units/units.module";
import { LocationContent } from "./location-content";
import { LocationReadsRepository } from "./location-reads.repository";
import { RoomsController } from "./rooms/rooms.controller";
import { RoomsRepository } from "./rooms/rooms.repository";
import { RoomsService } from "./rooms/rooms.service";
import { StructureController } from "./structure.controller";
import { StructureRepository } from "./structure.repository";
import { StructureService } from "./structure.service";
import { SubtreeDisciplinesController } from "./subtree-disciplines/subtree-disciplines.controller";
import { SubtreeDisciplinesService } from "./subtree-disciplines/subtree-disciplines.service";
import { TypologiesController } from "./typologies/typologies.controller";
import { TypologiesRepository } from "./typologies/typologies.repository";
import { TypologiesService } from "./typologies/typologies.service";
import { TypologyLocationRoomsRepository } from "./typologies/typology-location-rooms.repository";

@Module({
	imports: [DisciplinesModule, ProjectsModule, UnitsModule],
	controllers: [
		StructureController,
		TypologiesController,
		RoomsController,
		SubtreeDisciplinesController,
	],
	providers: [
		LocationContent,
		StructureService,
		StructureRepository,
		LocationReadsRepository,
		RoomsService,
		RoomsRepository,
		SubtreeDisciplinesService,
		TypologiesService,
		TypologiesRepository,
		TypologyLocationRoomsRepository,
	],
})
export class StructureModule {}
