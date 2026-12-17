import { randomUUID } from "node:crypto";
import { IncomingMessage, Server } from "node:http";
import { organizationSchema, organizationUnitsSchema } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq, inArray } from "drizzle-orm";
import request from "supertest";
import { z } from "zod";
import { AppModule } from "../src/app.module";
import { DATABASE, Database } from "../src/db/database.module";
import { license, member, organization, project, user } from "../src/db/schema";
import {
	createAccount,
	joinOrganization,
	organizationOf,
	PASSWORD,
	SignUps,
	signUp,
} from "./auth-support";
import { bootApp, SUPERTEST_CONNECTS_TO } from "./boot-app";

const SIGN_UP_ROUTE = "/api/auth/sign-up/email";
const SIGN_IN_ROUTE = "/api/auth/sign-in/email";

const sessionUserSchema = z.object({
	user: z.object({ id: z.string(), email: z.email() }),
});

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

async function membersOf(organizationId: string) {
	const rows = await db
		.select({ userId: member.userId })
		.from(member)
		.where(eq(member.organizationId, organizationId));
	return rows.map(({ userId }) => userId);
}

async function requestPathsDuring<T>(work: () => Promise<T>) {
	const paths: string[] = [];
	const recordPath = (req: IncomingMessage) =>
		paths.push(
			new URL(req.url ?? "/", `http://${SUPERTEST_CONNECTS_TO}`).pathname,
		);
	server.on("request", recordPath);
	try {
		return { result: await work(), paths };
	} finally {
		server.off("request", recordPath);
	}
}

describe("createAccount", () => {
	test("gives an account that signs in with the e-mail given, with no organization, membership or license", async () => {
		const name = `Conta Sem Construtora ${randomUUID()}`;
		const email = `${randomUUID()}@example.com`;
		const suite = new SignUps(server, db);
		try {
			const person = await createAccount(server, name, email);
			await suite.record(person.userId);

			const session = await person.agent.get("/api/auth/get-session");
			expect(sessionUserSchema.parse(session.body).user).toEqual({
				id: person.userId,
				email,
			});
			expect(
				await db.query.member.findMany({
					where: eq(member.userId, person.userId),
				}),
			).toEqual([]);
			expect(
				await db
					.select({ id: organization.id })
					.from(organization)
					.where(eq(organization.name, name)),
			).toEqual([]);
			expect(
				await db
					.select({ id: license.id })
					.from(license)
					.innerJoin(organization, eq(organization.id, license.organizationId))
					.where(eq(organization.name, name)),
			).toEqual([]);
		} finally {
			await suite.removeAll();
		}
	});
});

describe("signUp", () => {
	test("gives an account that signs in as the admin of an organization of its own with 500 free units, without a request to the sign-up route", async () => {
		const suite = new SignUps(server, db);
		try {
			const { result: person, paths } = await requestPathsDuring(() =>
				suite.add("Admin Criada pelo Ajudante"),
			);

			expect(paths).not.toContain(SIGN_UP_ROUTE);

			const session = await person.agent.get("/api/auth/get-session");
			const signedIn = sessionUserSchema.parse(session.body).user;
			expect(signedIn.id).toBe(person.userId);
			const signIn = await request(server)
				.post(SIGN_IN_ROUTE)
				.send({ email: signedIn.email, password: PASSWORD });
			expect(signIn.status).toBe(200);

			const own = organizationSchema.parse(
				(await person.agent.get("/api/organization")).body,
			);
			expect(own.role).toBe("admin");
			expect(await membersOf(own.id)).toEqual([person.userId]);
			const units = organizationUnitsSchema.parse(
				(await person.agent.get("/api/organization/units")).body,
			);
			expect(units).toEqual({
				contracted: 500,
				reserved: 0,
				free: 500,
				reclaimable: 0,
			});
		} finally {
			await suite.removeAll();
		}
	});
});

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
