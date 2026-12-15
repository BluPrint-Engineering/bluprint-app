import { Module } from "@nestjs/common";
import { TutorialController } from "./tutorial.controller";
import { TutorialRepository } from "./tutorial.repository";
import { TutorialService } from "./tutorial.service";

@Module({
	controllers: [TutorialController],
	providers: [TutorialService, TutorialRepository],
})
export class TutorialModule {}
