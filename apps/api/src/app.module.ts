import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { ClsPluginTransactional } from "@nestjs-cls/transactional";
import { TransactionalAdapterDrizzleOrm } from "@nestjs-cls/transactional-adapter-drizzle-orm";
import { ClsModule } from "nestjs-cls";
import { AccountDeletionModule } from "./account-deletion/account-deletion.module";
import { AuthModule } from "./auth/auth.module";
import { DATABASE, DatabaseModule } from "./db/database.module";
import { ContractorsModule } from "./contractors/contractors.module";
import { DisciplinesModule } from "./disciplines/disciplines.module";
import { FilesModule } from "./files/files.module";
import { HealthModule } from "./health/health.module";
import { InvitationsModule } from "./invitations/invitations.module";
import { LicensesModule } from "./licenses/licenses.module";
import { envSchema } from "./lib/env";
import { MailModule } from "./mail/mail.module";
import { OrganizationsModule } from "./organizations/organizations.module";
import { PeopleModule } from "./people/people.module";
import { PinsModule } from "./pins/pins.module";
import { PlansModule } from "./plans/plans.module";
import { ProfileModule } from "./profile/profile.module";
import { ProjectMembersModule } from "./project-members/project-members.module";
import { ProjectsModule } from "./projects/projects.module";
import { StructureModule } from "./structure/structure.module";
import { TeamAdditionsModule } from "./team-additions/team-additions.module";
import { TutorialModule } from "./tutorial/tutorial.module";

@Module({
	imports: [
		ConfigModule.forRoot({
			isGlobal: true,
			// Earlier entries win: .env.local overrides .env (ADR 0049)
			envFilePath: ["../../.env.local", "../../.env"],
			validate: (raw) => envSchema.parse(raw),
		}),
		DatabaseModule,
		ClsModule.forRoot({
			global: true,
			middleware: { mount: true },
			plugins: [
				new ClsPluginTransactional({
					imports: [DatabaseModule],
					adapter: new TransactionalAdapterDrizzleOrm({
						drizzleInstanceToken: DATABASE,
					}),
				}),
			],
		}),
		AuthModule,
		HealthModule,
		MailModule,
		FilesModule,
		LicensesModule,
		OrganizationsModule,
		PeopleModule,
		AccountDeletionModule,
		InvitationsModule,
		ProjectsModule,
		ProfileModule,
		ProjectMembersModule,
		TeamAdditionsModule,
		StructureModule,
		ContractorsModule,
		DisciplinesModule,
		PinsModule,
		PlansModule,
		TutorialModule,
	],
})
export class AppModule {}
