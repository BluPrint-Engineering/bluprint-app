import { Module } from "@nestjs/common";
import { MailModule } from "../mail/mail.module";
import { MembersModule } from "../members/members.module";
import { ProjectsModule } from "../projects/projects.module";
import { InvitationAcceptanceModule } from "./acceptance/invitation-acceptance.module";
import { InvitationAccess } from "./invitation-access";
import { InvitationActionsService } from "./invitation-actions.service";
import { InvitationBatchWriter } from "./invitation-batch-writer";
import { InvitationContextRepository } from "./invitation-context.repository";
import { InvitationListsService } from "./invitation-lists.service";
import { InvitationProjectsRepository } from "./invitation-projects.repository";
import { InvitationSender } from "./email/invitation-sender";
import { InvitationsController } from "./invitations.controller";
import { InvitationsRepository } from "./invitations.repository";
import { InvitationsService } from "./invitations.service";
import { OrganizationInvitationsController } from "./organization-invitations.controller";
import { ProjectInvitationsController } from "./project-invitations.controller";

@Module({
	imports: [
		InvitationAcceptanceModule,
		MailModule,
		MembersModule,
		ProjectsModule,
	],
	controllers: [
		InvitationsController,
		OrganizationInvitationsController,
		ProjectInvitationsController,
	],
	providers: [
		InvitationAccess,
		InvitationActionsService,
		InvitationBatchWriter,
		InvitationContextRepository,
		InvitationListsService,
		InvitationProjectsRepository,
		InvitationSender,
		InvitationsRepository,
		InvitationsService,
	],
})
export class InvitationsModule {}
