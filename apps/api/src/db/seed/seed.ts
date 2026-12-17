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
import { session, user } from "../schema";
import { organizations, people, platformAdmin } from "./fixture";
import { describeAccountRoles } from "./seed-summary";
import { assertSafeToWipe } from "./seed-guards";
import { seedOrganizations } from "./seed-organizations";
import { assertReservationsFit } from "./seed-units";
import { resolveSeedTarget } from "./seed-target";

// relative to apps/api, the cwd every api script runs from
config({ path: ["../../.env.local", "../../.env"] });

const env = envSchema.parse(process.env);

type Auth = ReturnType<typeof createAuth>;

async function openSeedApp() {
	// dynamic import: ConfigModule.forRoot snapshots process.env when app.module loads
	process.env.PASSWORD_BREACH_CHECK = "false";
	const { AppModule } = await import("../../app.module.js");
	return NestFactory.createApplicationContext(AppModule, {
		logger: ["error", "warn"],
	});
}

async function signUpPeople(
	auth: Auth,
	password: string,
): Promise<Map<string, string>> {
	const userIdByEmail = new Map<string, string>();
	for (const person of people) {
		const created = await auth.api.signUpEmail({
			body: { name: person.name, email: person.email, password },
		});
		userIdByEmail.set(person.email, created.user.id);
	}
	return userIdByEmail;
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
			if (target.kind === "remote") await assertSafeToWipe(db, target.host);
			// organization cascades to member/license/project/project_member; user cascades to session/account
			await db.execute(
				sql`TRUNCATE TABLE "user", "verification", "organization" CASCADE`,
			);
			const userIdByEmail = await signUpPeople(auth, target.password);
			await db
				.update(user)
				.set({ isPlatformAdmin: true })
				.where(eq(user.id, userIdByEmail.get(platformAdmin.email)!));
			await txHost.withTransaction(() =>
				seedOrganizations({
					txHost,
					organizationsRepository: app.get(OrganizationsRepository),
					licensesRepository: app.get(LicensesRepository),
					projectsRepository: app.get(ProjectsRepository),
					userIdByEmail,
				}),
			);
			await db.delete(session);
		});
		reportSeed(target);
	} finally {
		await app.close();
	}
}

void main();
