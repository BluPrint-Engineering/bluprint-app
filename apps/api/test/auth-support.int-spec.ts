import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { inArray } from "drizzle-orm";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { organization, project, user } from "../src/db/schema";
import {
	joinOrganization,
	organizationOf,
	SignUps,
	signUp,
} from "./auth-support";
import { bootApp } from "./boot-app";

let app: INestApplication;
let server: Server;
let db: Database;
let otherSuite: SignUps | undefined;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	server = app.getHttpServer() as Server;
	db = app.get<Database>(DATABASE);
	otherSuite = new SignUps(server, db);
});

afterAll(async () => {
	try {
		await otherSuite?.removeAll();
	} finally {
		await app.close();
	}
});

async function usersAmong(ids: string[]) {
	const rows = await db
		.select({ id: user.id })
		.from(user)
		.where(inArray(user.id, ids));
	return rows.map(({ id }) => id).toSorted();
}

async function organizationsAmong(ids: string[]) {
	const rows = await db
		.select({ id: organization.id })
		.from(organization)
		.where(inArray(organization.id, ids));
	return rows.map(({ id }) => id).toSorted();
}

describe("SignUps", () => {
	test("removing a suite's sign-ups deletes its people and organizations and keeps another suite's", async () => {
		const bystander = await otherSuite!.add("Pessoa de Outra Suíte");
		const bystanderOrganizationId = await organizationOf(db, bystander.userId);

		const suite = new SignUps(server, db);
		const admin = await suite.add("Admin da Construtora");
		const manager = await suite.add("Gerente Vinculada");
		const outsider = await suite.add("Pessoa de Outra Construtora");
		const organizationId = await organizationOf(db, admin.userId);
		const outsiderOrganizationId = await organizationOf(db, outsider.userId);
		await joinOrganization(db, manager, organizationId, "manager");
		await db.insert(project).values({ organizationId, name: "Casa Moinhos" });

		await suite.removeAll();

		expect(
			await usersAmong([
				admin.userId,
				manager.userId,
				outsider.userId,
				bystander.userId,
			]),
		).toEqual([bystander.userId]);
		expect(
			await organizationsAmong([
				organizationId,
				outsiderOrganizationId,
				bystanderOrganizationId,
			]),
		).toEqual([bystanderOrganizationId]);
	});

	test("removing a suite's sign-ups deletes a person it recorded after they signed up elsewhere, with their organization", async () => {
		const person = await signUp(server, "Pessoa Cadastrada pela Própria Suíte");
		const organizationId = await organizationOf(db, person.userId);

		const suite = new SignUps(server, db);
		await suite.record(person.userId);
		await suite.removeAll();

		expect(await usersAmong([person.userId])).toEqual([]);
		expect(await organizationsAmong([organizationId])).toEqual([]);
	});
});
