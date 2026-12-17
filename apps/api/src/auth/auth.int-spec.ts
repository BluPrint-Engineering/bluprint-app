import { randomUUID } from "node:crypto";
import {
	copyFileSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { Server } from "node:http";
import { join } from "node:path";
import { problemDetailsSchema, PROJECT_NOT_FOUND } from "@bluprint/shared";
import { Body, Controller, Get, INestApplication, Post } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import {
	AuthService,
	Session,
	UserSession,
} from "@thallesp/nestjs-better-auth";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Client, Pool } from "pg";
import request from "supertest";
import { z } from "zod";
import {
	joinOrganization,
	organizationOf,
	PASSWORD,
	type Person,
	SignUps,
	signUp,
} from "../../test/auth-support";
import { bootApp } from "../../test/boot-app";
import { AppModule } from "../app.module";
import { createDatabase, DATABASE, type Database } from "../db/database.module";
import { applyMigrations, migrationsFolder } from "../db/migrator";
import { project, projectMember, session, user } from "../db/schema";
import { createAuth } from "./auth";

@Controller("probe")
class ProbeController {
	@Get()
	whoAmI(@Session() session: UserSession): { userId: string } {
		return { userId: session.user.id };
	}

	@Post()
	echo(@Body() body: unknown): { received: unknown } {
		return { received: body };
	}
}

const authUserSchema = z.object({
	user: z.object({ id: z.string(), email: z.email() }),
});
const signInSchema = z.object({ token: z.string() });
const probeIdentitySchema = z.object({ userId: z.string() });
const probeEchoSchema = z.object({ received: z.unknown() });

const SIGN_UP = "/api/auth/sign-up/email";
const SIGN_IN = "/api/auth/sign-in/email";

const SESSION_TOKEN = "better-auth.session_token";
const SESSION_DATA = "better-auth.session_data";
const EIGHT_HOURS = 8 * 60 * 60;
const ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:5173";

let app: INestApplication;
let server: Server;
let db: Database;
let signUps: SignUps | undefined;
let forwardedFor = 1;

type Auth = ReturnType<typeof createAuth>;

let account: Person;
let signInResponse: request.Response;
let signedIn: ReturnType<typeof request.agent>;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
		controllers: [ProbeController],
	}).compile();

	app = await bootApp(moduleRef);

	server = app.getHttpServer() as Server;
	db = app.get<Database>(DATABASE);
	signUps = new SignUps(server, db);

	account = await signUps.add("Engenheira de Obra");
	signedIn = request.agent(server);
	signInResponse = await signedIn
		.post(SIGN_IN)
		.set("X-Forwarded-For", freshIp())
		.send({ email: account.email, password: PASSWORD });
	expect(signInResponse.status).toBe(200);
});

afterAll(async () => {
	try {
		await signUps?.removeAll();
	} finally {
		await app.close();
	}
});

function setCookieLines(res: request.Response): string[] {
	const raw = res.headers["set-cookie"] as unknown as string[] | undefined;
	return raw ?? [];
}

function sessionCookie(res: request.Response): string {
	const cookie = setCookieLines(res).find((line) =>
		line.includes(`${SESSION_TOKEN}=`),
	);
	expect(cookie).toBeDefined();
	return cookie as string;
}

function cookiePair(line: string): string {
	return line.split(";")[0] ?? "";
}

function isCacheCookie(pair: string): boolean {
	const name = pair.split("=")[0] ?? "";
	return name === SESSION_DATA || name.startsWith(`${SESSION_DATA}.`);
}

function cookieHeader(res: request.Response, cache: boolean): string {
	return setCookieLines(res)
		.map(cookiePair)
		.filter((pair) => cache || !isCacheCookie(pair))
		.join("; ");
}

function freshIp(): string {
	forwardedFor += 1;
	return `10.212.0.${forwardedFor}`;
}

async function signIn(on: Server, email: string) {
	const res = await request(on)
		.post(SIGN_IN)
		.set("X-Forwarded-For", freshIp())
		.send({ email, password: PASSWORD });
	expect(res.status).toBe(200);
	return res;
}

async function signedInAccount(name: string) {
	const person = await signUps!.add(name);
	const res = await signIn(server, person.email);
	return { ...person, res, token: signInSchema.parse(res.body).token };
}

async function withClient<T>(
	database: string,
	run: (client: Client) => Promise<T>,
): Promise<T> {
	const url = new URL(process.env.DATABASE_URL!);
	url.pathname = `/${database}`;
	const client = new Client({ connectionString: url.toString() });
	await client.connect();
	try {
		return await run(client);
	} finally {
		await client.end();
	}
}

async function boot(databaseUrl: string): Promise<{
	server: Server;
	close: () => Promise<void>;
}> {
	const pool = new Pool({ connectionString: databaseUrl });
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
		controllers: [ProbeController],
	})
		.overrideProvider(DATABASE)
		.useValue(createDatabase(pool))
		.compile();
	const booted = await bootApp(moduleRef);
	return {
		server: booted.getHttpServer() as Server,
		close: async () => {
			await booted.close();
			await pool.end();
		},
	};
}

describe("signing up", () => {
	test("answers 404 as problem details, with no cookie and no account", async () => {
		const email = `${randomUUID()}@example.com`;

		const res = await request(server)
			.post(SIGN_UP)
			.send({ email, password: PASSWORD, name: "Engenheira de Obra" });

		expect(res.status).toBe(404);
		expect(res.headers["content-type"]).toContain("application/problem+json");
		expect(problemDetailsSchema.parse(res.body)).toMatchObject({
			status: 404,
			code: "NOT_FOUND",
			instance: SIGN_UP,
		});
		expect(res.headers["set-cookie"]).toBeUndefined();
		expect(
			await db.query.user.findFirst({ where: eq(user.email, email) }),
		).toBeUndefined();
	});

	test("ignores isPlatformAdmin sent to the server call", async () => {
		const auth = app.get<AuthService<Auth>>(AuthService).instance;
		const body = {
			email: `${randomUUID()}@example.com`,
			password: PASSWORD,
			name: "Alguém Ambicioso",
			isPlatformAdmin: true,
		};

		const created = await auth.api.signUpEmail({ body });
		await signUps!.record(created.user.id);

		const stored = await db.query.user.findFirst({
			where: eq(user.id, created.user.id),
		});
		expect(stored?.isPlatformAdmin).toBe(false);
	});
});

describe("session cookie", () => {
	test("keeps the session when a request arrives inside 8 hours", async () => {
		const signed = await signedInAccount("Quem Continua");
		const createdAt = new Date(Date.now() - 9 * 60 * 60 * 1000);
		const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
		await db
			.update(session)
			.set({ createdAt, updatedAt: createdAt, expiresAt })
			.where(eq(session.token, signed.token));
		const before = await db.query.session.findFirst({
			where: eq(session.token, signed.token),
		});

		const probe = await request(server)
			.get("/api/probe")
			.set("Cookie", cookieHeader(signed.res, false));

		expect(probe.status).toBe(200);
		expect(probeIdentitySchema.parse(probe.body).userId).toBe(signed.userId);
		const after = await db.query.session.findFirst({
			where: eq(session.token, signed.token),
		});
		expect(after?.id).toBe(before?.id);
		expect(after?.createdAt.getTime()).toBeLessThan(
			Date.now() - EIGHT_HOURS * 1000,
		);
		const extended = after?.expiresAt.getTime() ?? 0;
		expect(extended).toBeGreaterThan(Date.now() + EIGHT_HOURS * 1000 - 60_000);
		expect(extended).toBeLessThan(Date.now() + EIGHT_HOURS * 1000 + 60_000);
	});

	test("answers 401 when the session cookie has been idle for 8 hours", async () => {
		const signed = await signedInAccount("Quem Parou");
		await db
			.update(session)
			.set({ expiresAt: new Date(Date.now() - 1000) })
			.where(eq(session.token, signed.token));

		const probe = await request(server)
			.get("/api/probe")
			.set("Cookie", cookieHeader(signed.res, false));

		expect(probe.status).toBe(401);
		expect(problemDetailsSchema.parse(probe.body).code).toBe("UNAUTHORIZED");
	});

	test("keeps the session cookie cache after the row is deleted, then answers 401", async () => {
		const signed = await signedInAccount("Cache Ainda Vale");
		expect(
			setCookieLines(signed.res).some((line) =>
				line.includes(`${SESSION_DATA}=`),
			),
		).toBe(true);
		await db.delete(session).where(eq(session.token, signed.token));

		const cached = await request(server)
			.get("/api/probe")
			.set("Cookie", cookieHeader(signed.res, true));

		expect(cached.status).toBe(200);
		expect(probeIdentitySchema.parse(cached.body).userId).toBe(signed.userId);

		const after = await request(server)
			.get("/api/probe")
			.set("Cookie", cookieHeader(signed.res, false));

		expect(after.status).toBe(401);
		expect(problemDetailsSchema.parse(after.body).code).toBe("UNAUTHORIZED");
	});

	test("answers 404 PROJECT_NOT_FOUND on the next request after removal from the project, with the session cookie cache still valid", async () => {
		const owner = await signUps!.add("Dona da Obra");
		const person = await signedInAccount("Removida da Obra");
		expect(
			setCookieLines(person.res).some((line) =>
				line.includes(`${SESSION_DATA}=`),
			),
		).toBe(true);
		const organizationId = await organizationOf(db, owner.userId);
		await joinOrganization(db, person, organizationId, "assistant");
		const [created] = await db
			.insert(project)
			.values({ organizationId, name: "Casa Moinhos" })
			.returning({ id: project.id });
		await db.insert(projectMember).values({
			projectId: created!.id,
			userId: person.userId,
			role: "assistant",
		});
		const path = `/api/projects/${created!.id}`;
		const cookies = cookieHeader(person.res, true);

		const before = await request(server).get(path).set("Cookie", cookies);
		expect(before.status).toBe(200);

		await db
			.delete(projectMember)
			.where(eq(projectMember.userId, person.userId));

		const after = await request(server).get(path).set("Cookie", cookies);

		expect(after.status).toBe(404);
		expect(problemDetailsSchema.parse(after.body).code).toBe(PROJECT_NOT_FOUND);
	});

	test("signing out ends only that session cookie", async () => {
		const signed = await signedInAccount("Dois Aparelhos");
		const other = await signIn(server, signed.email);

		const out = await request(server)
			.post("/api/auth/sign-out")
			.set("Origin", ORIGIN)
			.set("Cookie", cookieHeader(signed.res, true))
			.send({});

		expect(out.status).toBe(200);
		const cleared = setCookieLines(out).filter((line) =>
			line.includes("Max-Age=0"),
		);
		expect(cleared.some((line) => line.startsWith(`${SESSION_TOKEN}=`))).toBe(
			true,
		);
		expect(cleared.some((line) => line.startsWith(`${SESSION_DATA}=`))).toBe(
			true,
		);

		const gone = await request(server)
			.get("/api/probe")
			.set("Cookie", cookieHeader(signed.res, false));
		expect(gone.status).toBe(401);
		expect(problemDetailsSchema.parse(gone.body).code).toBe("UNAUTHORIZED");

		const still = await request(server)
			.get("/api/probe")
			.set("Cookie", cookieHeader(other, false));
		expect(still.status).toBe(200);
		expect(probeIdentitySchema.parse(still.body).userId).toBe(signed.userId);
	});

	test("ends every existing session once when the deploy migration runs", async () => {
		const journal = JSON.parse(
			readFileSync(join(migrationsFolder, "meta/_journal.json"), "utf8"),
		) as { entries: { tag: string; when: number }[] };
		const wipe = journal.entries.find(
			(entry) => entry.tag === "0012_end_existing_sessions",
		);
		expect(wipe).toBeDefined();

		const scratch = `bluprint_session_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
		const url = new URL(process.env.DATABASE_URL!);
		url.pathname = `/${scratch}`;
		const scratchUrl = url.toString();
		await withClient("postgres", (client) =>
			client.query(`CREATE DATABASE "${scratch}"`),
		);
		try {
			const priorMigrations = mkdtempSync(
				join(migrationsFolder, ".session-test-"),
			);
			try {
				mkdirSync(join(priorMigrations, "meta"));
				const entries = journal.entries.filter(
					(entry) => entry.when < wipe!.when,
				);
				writeFileSync(
					join(priorMigrations, "meta/_journal.json"),
					JSON.stringify({ ...journal, entries }),
				);
				for (const entry of entries) {
					copyFileSync(
						join(migrationsFolder, `${entry.tag}.sql`),
						join(priorMigrations, `${entry.tag}.sql`),
					);
				}
				const pool = new Pool({ connectionString: scratchUrl });
				try {
					await migrate(drizzle({ client: pool }), {
						migrationsFolder: priorMigrations,
					});
				} finally {
					await pool.end();
				}
			} finally {
				rmSync(priorMigrations, { recursive: true, force: true });
			}
			const booted = await boot(scratchUrl);
			try {
				const signedInOn = async (name: string) => {
					const person = await signUp(booted.server, name);
					return cookieHeader(await signIn(booted.server, person.email), false);
				};
				const probe = (cookie: string) =>
					request(booted.server).get("/api/probe").set("Cookie", cookie);

				const before = await signedInOn("Sessão Antiga");
				expect((await probe(before)).status).toBe(200);

				await applyMigrations(scratchUrl);

				const ended = await probe(before);
				expect(ended.status).toBe(401);
				expect(problemDetailsSchema.parse(ended.body).code).toBe(
					"UNAUTHORIZED",
				);

				const after = await signedInOn("Sessão Nova");
				await applyMigrations(scratchUrl);
				expect((await probe(after)).status).toBe(200);
			} finally {
				await booted.close();
			}
		} finally {
			await withClient("postgres", (client) =>
				client.query(`DROP DATABASE IF EXISTS "${scratch}" WITH (FORCE)`),
			);
		}
	}, 60_000);
});

describe("route protection", () => {
	test("refuses an undecorated route to an anonymous caller", async () => {
		const res = await request(server).get("/api/probe");

		expect(res.status).toBe(401);
		expect(problemDetailsSchema.parse(res.body).code).toBe("UNAUTHORIZED");
	});

	test("lets a signed-in caller through", async () => {
		const res = await signedIn.get("/api/probe");

		expect(res.status).toBe(200);
		expect(probeIdentitySchema.parse(res.body).userId).toBe(account.userId);
	});
});

describe("body parsing on our own routes", () => {
	test("still parses JSON, with Nest's own parser disabled", async () => {
		const res = await signedIn
			.post("/api/probe")
			.send({ name: "Casa Moinhos" });

		expect(res.status).toBe(201);
		expect(probeEchoSchema.parse(res.body).received).toEqual({
			name: "Casa Moinhos",
		});
	});
});

describe("signing in", () => {
	test("keeps the session cookie alive for 8 hours", () => {
		expect(sessionCookie(signInResponse)).toContain(`Max-Age=${EIGHT_HOURS}`);
	});

	test("keeps the session token out of reach of page JavaScript", () => {
		expect(sessionCookie(signInResponse)).toContain("HttpOnly");
	});

	test("rejects the wrong password, with Better Auth's code as problem details", async () => {
		const res = await request(server)
			.post(SIGN_IN)
			.send({ email: account.email, password: "senha-errada-123" });

		expect(res.status).toBe(401);
		expect(res.headers["set-cookie"]).toBeUndefined();
		expect(res.headers["content-type"]).toContain("application/problem+json");
		expect(problemDetailsSchema.parse(res.body)).toMatchObject({
			code: "INVALID_EMAIL_OR_PASSWORD",
			instance: SIGN_IN,
		});
	});

	test("accepts the right password and hands back a session", async () => {
		const agent = request.agent(server);

		const res = await agent
			.post(SIGN_IN)
			.send({ email: account.email, password: PASSWORD });

		expect(res.status).toBe(200);
		const session = await agent.get("/api/auth/get-session");
		expect(authUserSchema.parse(session.body).user.email).toBe(account.email);
	});

	test("refuses a cookie-bearing request from an untrusted origin", async () => {
		const res = await signedIn
			.post(SIGN_IN)
			.set("Origin", "http://evil.example.com")
			.send({ email: account.email, password: PASSWORD });

		expect(res.status).toBe(403);
		expect(problemDetailsSchema.parse(res.body).code).toBe("INVALID_ORIGIN");
	});

	test("blocks repeated attempts before they can guess", async () => {
		let limited: request.Response | undefined;

		for (let attempt = 0; attempt < 12 && !limited; attempt++) {
			const res = await request(server)
				.post(SIGN_IN)
				.send({ email: account.email, password: "senha-errada-123" });
			if (res.status === 429) limited = res;
		}

		expect(limited).toBeDefined();
		expect(problemDetailsSchema.parse(limited?.body).code).toBe(
			"TOO_MANY_REQUESTS",
		);
		expect(limited?.headers["x-retry-after"]).toBeDefined();
	}, 60_000);
});
