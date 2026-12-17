import { Module } from "@nestjs/common";
import { MembersModule } from "../members/members.module";
import { TeamAdditionsController } from "./team-additions.controller";
import { TeamAdditionsRepository } from "./team-additions.repository";
import { TeamAdditionsService } from "./team-additions.service";

@Module({
	imports: [MembersModule],
	controllers: [TeamAdditionsController],
	providers: [TeamAdditionsService, TeamAdditionsRepository],
})
export class TeamAdditionsModule {}
