import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { SignUps } from "../../../test/auth-support";
import { bootApp } from "../../../test/boot-app";
import { AppModule } from "../../app.module";
import { DATABASE, Database } from "../../db/database.module";
import { license, member, organization } from "../../db/schema";
import { MembersRepository } from "../../members/members.repository";
import { SignupProvisioning } from "./signup-provisioning";

const SIGN_UP = "/api/auth/sign-up/email";
const SIGN_IN = "/api/auth/sign-in/email";
const PASSWORD = "senha-de-obra-123";

let app: INestApplication;
let server: Server;
let db: Database;
let signUps: SignUps | undefined;

let account: { email: string; userId: string };

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	server = app.getHttpServer() as Server;
	db = app.get<Database>(DATABASE);
	signUps = new SignUps(server, db);

	const email = `${randomUUID()}@example.com`;
	const res = await request(server)
		.post(SIGN_UP)
		.send({ email, password: PASSWORD, name: "Engenheira de Obra" });

	expect(res.status).toBe(200);
	account = { email, userId: (res.body as { user: { id: string } }).user.id };
	await signUps.record(account.userId);
});

afterAll(async () => {
	try {
		await signUps?.removeAll();
	} finally {
		await app.close();
	}
});

async function tenantOf(userId: string) {
	const links = await db.query.member.findMany({
		where: eq(member.userId, userId),
	});
	const licenses = links[0]
		? await db.query.license.findMany({
				where: eq(license.organizationId, links[0].organizationId),
			})
		: [];
	return { links, licenses };
}

describe("signing up", () => {
	test("creates one organization and one admin membership", async () => {
		const { links } = await tenantOf(account.userId);

		expect(links).toHaveLength(1);
		expect(links[0]?.role).toBe("admin");
	});

	test("creates one license of 500 units for that organization", async () => {
		const { licenses } = await tenantOf(account.userId);

		expect(licenses).toHaveLength(1);
		expect(licenses[0]?.units).toBe(500);
	});

	test("leaves the organization with that one member and nobody else", async () => {
		const { links } = await tenantOf(account.userId);
		const everyone = await db.query.member.findMany({
			where: eq(member.organizationId, links[0]!.organizationId),
		});

		expect(everyone).toHaveLength(1);
	});
});

describe("signing in again", () => {
	test("does not provision a second time", async () => {
		const res = await request(server)
			.post(SIGN_IN)
			.send({ email: account.email, password: PASSWORD });
		expect(res.status).toBe(200);

		const { links, licenses } = await tenantOf(account.userId);

		expect(links).toHaveLength(1);
		expect(licenses).toHaveLength(1);
	});
});

describe("when provisioning fails", () => {
	test("leaves no user behind, and no session", async () => {
		const email = `${randomUUID()}@example.com`;
		jest
			.spyOn(app.get(SignupProvisioning), "provisionTenant")
			.mockRejectedValueOnce(new Error("provisioning is down"));

		const failed = await request(server)
			.post(SIGN_UP)
			.send({ email, password: PASSWORD, name: "Engenheira de Obra" });

		expect(failed.status).toBeGreaterThanOrEqual(400);
		expect(failed.headers["set-cookie"]).toBeUndefined();

		const retry = await request(server)
			.post(SIGN_UP)
			.send({ email, password: PASSWORD, name: "Engenheira de Obra" });

		expect(retry.status).toBe(200);
		await signUps!.record((retry.body as { user: { id: string } }).user.id);
	});

	test("leaves no organization behind when a later write fails", async () => {
		const name = `Engenheira ${randomUUID()}`;
		jest
			.spyOn(app.get(MembersRepository), "insert")
			.mockRejectedValueOnce(new Error("membership write failed"));

		const failed = await request(server)
			.post(SIGN_UP)
			.send({ email: `${randomUUID()}@example.com`, password: PASSWORD, name });

		expect(failed.status).toBeGreaterThanOrEqual(400);
		expect(
			await db.query.organization.findFirst({
				where: eq(organization.name, name),
			}),
		).toBeUndefined();
	});
});
