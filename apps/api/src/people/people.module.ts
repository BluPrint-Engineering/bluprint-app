import { Module } from "@nestjs/common";
import { MembersModule } from "../members/members.module";
import { PeopleController } from "./people.controller";
import { PeopleRepository } from "./people.repository";
import { PeopleService } from "./people.service";

@Module({
	imports: [MembersModule],
	controllers: [PeopleController],
	providers: [PeopleService, PeopleRepository],
})
export class PeopleModule {}
