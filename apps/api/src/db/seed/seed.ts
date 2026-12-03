import "reflect-metadata";
import { TransactionHost } from "@nestjs-cls/transactional";
import { NestFactory } from "@nestjs/core";
import { AuthService } from "@thallesp/nestjs-better-auth";
import { config } from "dotenv";
import { eq, sql } from "drizzle-orm";
import { ClsService } from "nestjs-cls";
import { createAuth } from "../../auth/auth";
import { LicensesRepository } from "../../licenses/licenses.repository";
import { envSchema } from "../../lib/env";
import { OrganizationsRepository } from "../../organizations/organizations.repository";
import { ProjectsRepository } from "../../projects/projects.repository";
import { DATABASE, Database, DatabaseAdapter } from "../database.module";
import { member, organization, projectMember, session, user } from "../schema";
import { organizations, people, platformAdmin } from "./fixture";
import { describeAccountRoles } from "./seed-summary";
import { insertStructure } from "./seed-insert";
import { assertReservationsFit } from "./seed-units";
import { resolveSeedTarget } from "./seed-target";

// relative to apps/api, the cwd every api script runs from
config({ path: ["../../.env.local", "../../.env"] });

const env = envSchema.parse(process.env);

type Auth = ReturnType<typeof createAuth>;

// TODO(#11): the discard step goes with self-signup (ADR 0012)
async function signUpAndDiscardScaffolding(
	db: Database,
	auth: Auth,
	person: { name: string; email: string },
	password: string,
): Promise<string> {
	const result = await auth.api.signUpEmail({
		body: { name: person.name, email: person.email, password },
	});
	const userId = result.user.id;

	const scaffold = await db.query.member.findFirst({
		where: eq(member.userId, userId),
	});
	if (scaffold) {
		await db
			.delete(organization)
			.where(eq(organization.id, scaffold.organizationId));
	}

	return userId;
}

async function openSeedApp() {
	// signUpAndDiscardScaffolding needs self-signup on; dynamic import: ConfigModule.forRoot snapshots process.env when app.module loads
	process.env.ALLOW_SELF_SIGNUP = "true";
	process.env.PASSWORD_BREACH_CHECK = "false";
	const { AppModule } = await import("../../app.module.js");
	return NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
}

async function signUpPeople(
	db: Database,
	auth: Auth,
	password: string,
): Promise<Map<string, string>> {
	const userIdByEmail = new Map<string, string>();
	for (const person of people) {
		const userId = await signUpAndDiscardScaffolding(
			db,
			auth,
			person,
			password,
		);
		userIdByEmail.set(person.email, userId);
	}
	return userIdByEmail;
}

async function seedOrganizations(
	txHost: TransactionHost<DatabaseAdapter>,
	organizationsRepository: OrganizationsRepository,
	licensesRepository: LicensesRepository,
	projectsRepository: ProjectsRepository,
	userIdByEmail: Map<string, string>,
): Promise<void> {
	for (const org of organizations) {
		const createdOrganization = await organizationsRepository.insert({
			name: org.name,
		});

		for (const units of org.licenses) {
			await licensesRepository.insert(createdOrganization.id, units);
		}

		for (const orgMember of org.members) {
			await txHost.tx.insert(member).values({
				organizationId: createdOrganization.id,
				userId: userIdByEmail.get(orgMember.email)!,
				role: orgMember.role,
			});
		}

		for (const seedProject of org.projects) {
			const createdProject = await projectsRepository.insert({
				organizationId: createdOrganization.id,
				name: seedProject.name,
				reservedUnits: seedProject.reservedUnits,
				...(seedProject.delivered && {
					status: "delivered",
					deliveredBy: userIdByEmail.get(seedProject.delivered.by)!,
					deliveredAt: seedProject.delivered.at,
				}),
			});

			if (seedProject.structure) {
				await insertStructure(
					txHost.tx,
					createdProject.id,
					seedProject.structure,
				);
			}

			for (const projectMemberSeed of seedProject.members) {
				await txHost.tx.insert(projectMember).values({
					projectId: createdProject.id,
					userId: userIdByEmail.get(projectMemberSeed.email)!,
					role: projectMemberSeed.role,
				});
			}
		}
	}
}

function reportSeed(target: ReturnType<typeof resolveSeedTarget>): void {
	if (target.kind === "local") {
		console.log(
			`Seeded ${people.length} accounts, password "${target.password}":`,
		);
		for (const person of people) {
			console.log(`  ${person.email}`);
		}
		return;
	}
	console.log(
		`Seeded ${people.length} accounts on ${target.host}, all with SEED_PASSWORD:`,
	);
	for (const { email, roles } of describeAccountRoles(
		people,
		organizations,
		platformAdmin,
	)) {
		console.log(`  ${email}  ${roles}`);
	}
}

async function main(): Promise<void> {
	const target = resolveSeedTarget(env.DATABASE_URL, process.env, people);
	organizations.forEach(assertReservationsFit);
	const app = await openSeedApp();
	const db = app.get<Database>(DATABASE);
	const auth = app.get<AuthService<Auth>>(AuthService).instance;
	const txHost = app.get<TransactionHost<DatabaseAdapter>>(TransactionHost);

	try {
		await app.get(ClsService).run(async () => {
			// organization cascades to member/license/project/project_member; user cascades to session/account
			await db.execute(
				sql`TRUNCATE TABLE "user", "verification", "organization" CASCADE`,
			);
			const userIdByEmail = await signUpPeople(db, auth, target.password);
			await db
				.update(user)
				.set({ isPlatformAdmin: true })
				.where(eq(user.id, userIdByEmail.get(platformAdmin.email)!));
			await txHost.withTransaction(() =>
				seedOrganizations(
					txHost,
					app.get(OrganizationsRepository),
					app.get(LicensesRepository),
					app.get(ProjectsRepository),
					userIdByEmail,
				),
			);
			await db.delete(session);
		});
		reportSeed(target);
	} finally {
		await app.close();
	}
}

void main();
