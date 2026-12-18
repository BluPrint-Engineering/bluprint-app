import { Server } from "node:http";
import {
	PASSWORD_TOO_GUESSABLE_CODE,
	problemDetailsSchema,
} from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { z } from "zod";
import { PASSWORD, type Person, SignUps } from "../../../test/auth-support";
import { bootApp } from "../../../test/boot-app";
import { AppModule } from "../../app.module";
import { DATABASE, type Database } from "../../db/database.module";
import { session } from "../../db/schema";

const CHANGE_PASSWORD = "/api/auth/change-password";
const VERIFY_PASSWORD = "/api/auth/verify-password";
const SIGN_IN = "/api/auth/sign-in/email";
const NEW_PASSWORD = "telhado-verde-sobre-laje-88";
const RATE_LIMIT = 5;
const userSchema = z.object({ user: z.object({ id: z.string() }) });
const changeSchema = userSchema.extend({ token: z.string() });
const currentSessionSchema = z.object({
	session: z.object({ token: z.string() }),
});
const ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";

let app: INestApplication;
let server: Server;
let db: Database;
let signUps: SignUps | undefined;
let forwardedFor = 1;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();
	app = await bootApp(moduleRef);
	server = app.getHttpServer() as Server;
	db = app.get<Database>(DATABASE);
	signUps = new SignUps(server, db);
});

afterAll(async () => {
	try {
		await signUps?.removeAll();
	} finally {
		await app.close();
	}
});

function freshIp(): string {
	forwardedFor += 1;
	return `10.241.${Math.floor(forwardedFor / 250)}.${forwardedFor % 250}`;
}

function signInWith(email: string, password: string) {
	return request(server)
		.post(SIGN_IN)
		.set("X-Forwarded-For", freshIp())
		.send({ email, password });
}

function change(person: Person, body: Record<string, unknown>, ip = freshIp()) {
	return person.agent
		.post(CHANGE_PASSWORD)
		.set("Origin", ORIGIN)
		.set("X-Forwarded-For", ip)
		.send({
			currentPassword: PASSWORD,
			newPassword: NEW_PASSWORD,
			revokeOtherSessions: true,
			...body,
		});
}

async function sessionCount(person: Person): Promise<number> {
	const rows = await db
		.select({ id: session.id })
		.from(session)
		.where(eq(session.userId, person.userId));
	return rows.length;
}

async function expectPasswordUnchanged(person: Person) {
	expect((await signInWith(person.email, PASSWORD)).status).toBe(200);
	expect((await signInWith(person.email, NEW_PASSWORD)).status).toBe(401);
}

describe("POST /api/auth/change-password", () => {
	test("saves the new password and leaves only this device's session", async () => {
		const person = await signUps!.add("Troca ok");
		expect((await signInWith(person.email, PASSWORD)).status).toBe(200);
		expect(await sessionCount(person)).toBe(2);

		const res = await change(person, {});

		expect(res.status).toBe(200);
		const changed = changeSchema.parse(res.body);
		expect(changed.user.id).toBe(person.userId);
		expect(await sessionCount(person)).toBe(1);
		// the cookie cache would answer from the old session for 5 minutes
		const stillIn = await person.agent
			.get("/api/auth/get-session?disableCookieCache=true")
			.set("X-Forwarded-For", freshIp());
		expect(currentSessionSchema.parse(stillIn.body).session.token).toBe(
			changed.token,
		);
		expect((await signInWith(person.email, PASSWORD)).status).toBe(401);
		expect((await signInWith(person.email, NEW_PASSWORD)).status).toBe(200);
	});

	test("a wrong current password answers 400 INVALID_PASSWORD and changes nothing", async () => {
		const person = await signUps!.add("Senha atual errada");

		const res = await change(person, { currentPassword: "senha-errada-999" });

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe("INVALID_PASSWORD");
		await expectPasswordUnchanged(person);
	});

	test.each([
		["too short", "curta-1", "PASSWORD_TOO_SHORT"],
		["too guessable", "bluprint123", PASSWORD_TOO_GUESSABLE_CODE],
	])(
		"a new password that is %s answers 400 %s and changes nothing",
		async (_name, newPassword, code) => {
			const person = await signUps!.add("Senha nova fraca");

			const res = await change(person, { newPassword });

			expect(res.status).toBe(400);
			expect(problemDetailsSchema.parse(res.body).code).toBe(code);
			await expectPasswordUnchanged(person);
		},
	);

	test.each([
		["absent", undefined],
		["false", false],
	])(
		"revokeOtherSessions %s answers 400 VALIDATION_FAILED and changes nothing",
		async (_name, revokeOtherSessions) => {
			const person = await signUps!.add("Sem revogar");

			const res = await change(person, { revokeOtherSessions });

			expect(res.status).toBe(400);
			expect(problemDetailsSchema.parse(res.body).code).toBe(
				"VALIDATION_FAILED",
			);
			await expectPasswordUnchanged(person);
		},
	);

	test("without a session answers 401", async () => {
		const res = await request(server)
			.post(CHANGE_PASSWORD)
			.set("X-Forwarded-For", freshIp())
			.send({
				currentPassword: PASSWORD,
				newPassword: NEW_PASSWORD,
				revokeOtherSessions: true,
			});

		expect(res.status).toBe(401);
	});

	test("the sixth request in a minute from one IP answers 429", async () => {
		const person = await signUps!.add("Limite");
		const ip = freshIp();

		const answers: number[] = [];
		for (let attempt = 0; attempt <= RATE_LIMIT; attempt += 1) {
			answers.push(
				(await change(person, { currentPassword: "errada-1234" }, ip)).status,
			);
		}

		expect(answers).toEqual([400, 400, 400, 400, 400, 429]);
	});
});

describe("POST /api/auth/verify-password", () => {
	test("is closed over HTTP even with a session", async () => {
		const person = await signUps!.add("Verifica fechada");

		const res = await person.agent
			.post(VERIFY_PASSWORD)
			.set("Origin", ORIGIN)
			.set("X-Forwarded-For", freshIp())
			.send({ password: PASSWORD });

		expect(res.status).toBe(404);
	});
});
