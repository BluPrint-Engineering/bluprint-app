import { Module } from "@nestjs/common";
import { ProfileModule } from "../../profile/profile.module";
import { MembersModule } from "../../members/members.module";
import { InvitationAcceptanceController } from "./invitation-acceptance.controller";
import { InvitationAcceptanceRepository } from "./invitation-acceptance.repository";
import { InvitationAcceptanceService } from "./invitation-acceptance.service";
import { InvitationAcceptanceWriter } from "./invitation-acceptance-writer";
import { InvitationSignUpService } from "./invitation-sign-up.service";
import { InviteeAccounts } from "./invitee-accounts";
import { MyInvitationsController } from "./my-invitations.controller";

@Module({
	imports: [MembersModule, ProfileModule],
	controllers: [InvitationAcceptanceController, MyInvitationsController],
	providers: [
		InvitationAcceptanceRepository,
		InvitationAcceptanceService,
		InvitationAcceptanceWriter,
		InvitationSignUpService,
		InviteeAccounts,
	],
})
export class InvitationAcceptanceModule {}
