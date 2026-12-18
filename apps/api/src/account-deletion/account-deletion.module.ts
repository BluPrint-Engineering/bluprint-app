import { Module } from "@nestjs/common";
import { MembersModule } from "../members/members.module";
import { ProfileModule } from "../profile/profile.module";
import { AccountDeletionController } from "./account-deletion.controller";
import { AccountDeletionRepository } from "./account-deletion.repository";
import { AccountDeletionService } from "./account-deletion.service";
import { PasswordAttempts } from "./password-attempts";

@Module({
	imports: [MembersModule, ProfileModule],
	controllers: [AccountDeletionController],
	providers: [
		AccountDeletionService,
		AccountDeletionRepository,
		PasswordAttempts,
	],
})
export class AccountDeletionModule {}
