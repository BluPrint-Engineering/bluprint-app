import { createHash, randomUUID } from "node:crypto";
import { Server } from "node:http";
import { problemDetailsSchema } from "@bluprint/shared";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AuthService } from "@thallesp/nestjs-better-auth";
import request from "supertest";
import { createAccount, PASSWORD, SignUps } from "../../../test/auth-support";
import { bootApp } from "../../../test/boot-app";
import { DATABASE, Database } from "../../db/database.module";
import { createAuth } from "../auth";

type Auth = ReturnType<typeof createAuth>;

const CHANGE_PASSWORD = "/api/auth/change-password";
const RESET_PASSWORD = "/api/auth/reset-password";
const BREACHED_PASSWORD = "andaime-vazado-na-rede";

let app: INestApplication;
let server: Server;
let signUps: SignUps | undefined;
let signedIn: ReturnType<typeof request.agent>;

function stubPwnedPasswords() {
	const hash = createHash("sha1")
		.update(BREACHED_PASSWORD)
		.digest("hex")
		.toUpperCase();
	const realFetch = globalThis.fetch;
	return jest.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
		const url = input instanceof Request ? input.url : String(input);
		if (!url.startsWith("https://api.pwnedpasswords.com/range/")) {
			return realFetch(input, init);
		}
		const body = url.endsWith(hash.slice(0, 5))
			? `${hash.slice(5)}:42\r\n0000000000000000000000000000000000A:0`
			: "0000000000000000000000000000000000A:0";
		return Promise.resolve(new Response(body, { status: 200 }));
	});
}

function createAccountWith(password: string, name = "Engenheira de Obra") {
	const auth = app.get<AuthService<Auth>>(AuthService).instance;
	return auth.api.signUpEmail({
		body: { email: `${randomUUID()}@example.com`, password, name },
	});
}

function refusalWith(code: string) {
	return {
		statusCode: 400,
		body: expect.objectContaining({ code }) as { code: string },
	};
}

beforeAll(async () => {
	process.env.PASSWORD_BREACH_CHECK = "true";
	stubPwnedPasswords();
	const { AppModule } = await import("../../app.module.js");

	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();

	app = await bootApp(moduleRef);

	server = app.getHttpServer() as Server;
	signUps = new SignUps(server, app.get<Database>(DATABASE));

	const person = await createAccount(server, "Engenheira de Obra");
	await signUps.record(person.userId);
	signedIn = person.agent;
});

afterAll(async () => {
	jest.restoreAllMocks();
	try {
		await signUps?.removeAll();
	} finally {
		await app.close();
	}
});

describe("creating an account through the server", () => {
	test("rejects a password built on the product's name", async () => {
		await expect(createAccountWith("bluprint123")).rejects.toMatchObject(
			refusalWith("PASSWORD_TOO_GUESSABLE"),
		);
	});

	test("rejects a password built on the person's own name", async () => {
		await expect(
			createAccountWith("Marcela#2026", "Marcela Duarte"),
		).rejects.toMatchObject(refusalWith("PASSWORD_TOO_GUESSABLE"));
	});

	test("rejects a password longer than 64 characters", async () => {
		await expect(
			createAccountWith("prumo-nivel-esquadro-".repeat(4)),
		).rejects.toMatchObject(refusalWith("PASSWORD_TOO_LONG"));
	});

	test("rejects a password found in a breach", async () => {
		await expect(createAccountWith(BREACHED_PASSWORD)).rejects.toMatchObject(
			refusalWith("PASSWORD_COMPROMISED"),
		);
	});
});

describe("changing the password", () => {
	test("applies the same blocklist, using the signed-in person's name", async () => {
		const res = await signedIn
			.post(CHANGE_PASSWORD)
			.set("Origin", process.env.CORS_ORIGIN ?? "http://localhost:5173")
			.send({
				currentPassword: PASSWORD,
				newPassword: "engenheira-2026",
				revokeOtherSessions: true,
			});

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe(
			"PASSWORD_TOO_GUESSABLE",
		);
	});
});

describe("resetting the password", () => {
	test("applies the context-free blocklist before the reset token is checked", async () => {
		const res = await request(server)
			.post(RESET_PASSWORD)
			.send({ newPassword: "bluprint123", token: randomUUID() });

		expect(res.status).toBe(400);
		expect(problemDetailsSchema.parse(res.body).code).toBe(
			"PASSWORD_TOO_GUESSABLE",
		);
	});
});
