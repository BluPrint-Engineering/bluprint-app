import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Server } from "node:http";
import { join } from "node:path";
import { problemDetailsSchema } from "@bluprint/shared";
import { INestApplication, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Test } from "@nestjs/testing";
import { eq } from "drizzle-orm";
import request from "supertest";
import { PASSWORD, SignUps } from "../../../test/auth-support";
import { bootApp } from "../../../test/boot-app";
import { AppModule } from "../../app.module";
import { DATABASE, type Database } from "../../db/database.module";
import { session, user, verification } from "../../db/schema";
import {
	MailMessage,
	MailReceipt,
	MailSendError,
} from "../../mail/mail-message";
import { MemoryMailTransport } from "../../mail/transports/memory-mail-transport";

const REQUEST_LINK = "/api/auth/request-password-reset";
const RESET_PASSWORD = "/api/auth/reset-password";
const SIGN_IN = "/api/auth/sign-in/email";
const NEW_PASSWORD = "telhado-verde-sobre-laje-88";
const SAME_ANSWER = {
	status: true,
	message:
		"If this email exists in our system, check your email for the reset link",
};
const EMAIL_SNAPSHOT = join(
	__dirname,
	"../../../coverage/emails/password-reset.html",
);

let app: INestApplication;
let server: Server;
let db: Database;
let memory: MemoryMailTransport;
let appUrl: string;
let signUps: SignUps | undefined;
let forwardedFor = 1;
let releaseHeldSend: () => void = () => undefined;

beforeAll(async () => {
	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();
	app = await bootApp(moduleRef);
	server = app.getHttpServer() as Server;
	db = app.get<Database>(DATABASE);
	memory = app.get(MemoryMailTransport);
	appUrl = app.get(ConfigService).getOrThrow<string>("APP_URL");
	signUps = new SignUps(server, db);
});

afterAll(async () => {
	try {
		await signUps?.removeAll();
	} finally {
		await app.close();
	}
});

afterEach(() => {
	releaseHeldSend();
	jest.restoreAllMocks();
});

function freshIp(): string {
	forwardedFor += 1;
	return `10.231.${Math.floor(forwardedFor / 250)}.${forwardedFor % 250}`;
}

async function account(name: string) {
	const person = await signUps!.add(name);
	const found = await db.query.user.findFirst({
		where: eq(user.id, person.userId),
	});
	return { ...person, email: found!.email };
}

function requestLink(email: string, ip = freshIp()) {
	return request(server)
		.post(REQUEST_LINK)
		.set("X-Forwarded-For", ip)
		.send({ email });
}

function resetPassword(token: string, newPassword = NEW_PASSWORD) {
	return request(server)
		.post(RESET_PASSWORD)
		.set("X-Forwarded-For", freshIp())
		.send({ token, newPassword });
}

function signIn(email: string, password: string) {
	return request(server)
		.post(SIGN_IN)
		.set("X-Forwarded-For", freshIp())
		.send({ email, password });
}

function mailsTo(email: string): MailMessage[] {
	return memory.sent.filter((message) => message.to === email);
}

function linkIn(message: MailMessage): { link: string; token: string } {
	const prefix = `${appUrl.replace(/\/$/, "")}/reset-password/`;
	const found = message.text
		.split(/\s+/)
		.find((word) => word.startsWith(prefix));
	expect(found).toBeDefined();
	return { link: found!, token: found!.slice(prefix.length) };
}

async function accountWithLink(name: string) {
	const person = await account(name);
	const res = await requestLink(person.email);
	expect(res.status).toBe(200);
	const [message] = mailsTo(person.email);
	return { ...person, ...linkIn(message!) };
}

function codeOf(res: request.Response): string | undefined {
	return problemDetailsSchema.parse(res.body).code;
}

function sha256Prefix(value: string): string {
	return createHash("sha256").update(value).digest("hex").slice(0, 32);
}

describe("requesting a link", () => {
	test("for an account, sends one email with the S4 texts and a link that opens the app", async () => {
		const { email } = await account("Ana Lima");

		const res = await requestLink(email);

		expect(res.status).toBe(200);
		expect(res.body).toEqual(SAME_ANSWER);
		const sent = mailsTo(email);
		expect(sent).toHaveLength(1);
		const message = sent[0]!;
		const { link, token } = linkIn(message);
		expect(token).toMatch(/^[A-Za-z0-9]{24}$/);
		expect(message.subject).toBe("Criar uma senha nova no BluPrint");
		expect(message.template).toBe("password-reset");
		expect(message.idempotencyKey).toBe(`password-reset/${sha256Prefix(link)}`);
		expect(message.html).toContain(`href="${link}"`);
		expect(message.html).toContain(">Senha nova</h1>");
		expect(message.html).toContain(`>${email}</p>`);
		expect(message.html).toContain(">Criar senha nova</a>");
		expect(message.html).toContain(
			"Vale 1 hora. Não pediu? Ignore este e-mail; a sua senha continua a mesma.",
		);
		expect(message.html).toContain(
			`src="${new URL("/brand/logo-lockup.png", appUrl).href}"`,
		);
		expect(message.html).toContain(
			`src="${new URL("/brand/logo-lockup-white.png", appUrl).href}"`,
		);
		expect(message.text).toBe(
			`Senha nova\n\n${email}\n\nCriar senha nova: ${link}\n\nVale 1 hora. Não pediu? Ignore este e-mail; a sua senha continua a mesma.\n`,
		);
	});

	test("for an unknown email, answers the same and sends nothing", async () => {
		const { email } = await account("Bruno Reis");
		const known = await requestLink(email);
		const unknownEmail = `${randomUUID()}@example.com`;
		const sentBefore = memory.sent.length;

		const unknown = await requestLink(unknownEmail);

		expect(unknown.status).toBe(known.status);
		expect(unknown.body).toEqual(known.body);
		expect(memory.sent).toHaveLength(sentBefore);
		expect(mailsTo(unknownEmail)).toEqual([]);
	});

	test("answers before the email goes out", async () => {
		const { email } = await account("Carla Dias");
		const held = new Promise<MailReceipt>((resolve) => {
			releaseHeldSend = () => resolve({ messageId: "memory-held" });
		});
		const send = jest.spyOn(memory, "send").mockReturnValueOnce(held);

		const res = await requestLink(email);

		expect(res.status).toBe(200);
		expect(res.body).toEqual(SAME_ANSWER);
		expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: email }));
	});

	test("a failed send answers the same and logs the idempotency key, never the link or the email", async () => {
		const { email } = await account("Diego Prado");
		const warned = jest
			.spyOn(Logger.prototype, "warn")
			.mockImplementation(() => undefined);
		const logged = jest
			.spyOn(Logger.prototype, "log")
			.mockImplementation(() => undefined);
		let attempted: MailMessage | undefined;
		jest.spyOn(memory, "send").mockImplementationOnce((message) => {
			attempted = message;
			return Promise.reject(new MailSendError("unavailable", "Resend is down"));
		});

		const res = await requestLink(email);

		expect(res.status).toBe(200);
		expect(res.body).toEqual(SAME_ANSWER);
		const { link, token } = linkIn(attempted!);
		const lines = [...warned.mock.calls, ...logged.mock.calls]
			.map(([line]) => String(line))
			.join("\n");
		expect(lines).toContain(
			`idempotencyKey=password-reset/${sha256Prefix(link)}`,
		);
		expect(lines).not.toContain(token);
		expect(lines).not.toContain(email);
	});

	test("keeps only a hash of the link in the verification table", async () => {
		const { userId, token } = await accountWithLink("Elisa Moura");

		const rows = await db.select().from(verification);

		const forAccount = rows.filter((row) => row.value === userId);
		expect(forAccount).toHaveLength(1);
		const holdingToken = rows.filter(
			(row) => row.identifier.includes(token) || row.value.includes(token),
		);
		expect(holdingToken).toEqual([]);
	});

	test("the fourth request from one IP within an hour answers 429 with X-Retry-After", async () => {
		const ip = freshIp();
		const email = `${randomUUID()}@example.com`;
		const statuses: number[] = [];
		for (let attempt = 0; attempt < 3; attempt += 1) {
			statuses.push((await requestLink(email, ip)).status);
		}

		const fourth = await requestLink(email, ip);

		expect(statuses).toEqual([200, 200, 200]);
		expect(fourth.status).toBe(429);
		const retryAfter = Number(fourth.headers["x-retry-after"]);
		expect(retryAfter).toBeGreaterThan(3500);
		expect(retryAfter).toBeLessThanOrEqual(3600);
	});

	test("keeps the email HTML in coverage/emails for the visual review", async () => {
		const { email } = await account("Ana Lima");
		await requestLink(email);
		const [message] = mailsTo(email);

		mkdirSync(join(EMAIL_SNAPSHOT, ".."), { recursive: true });
		writeFileSync(EMAIL_SNAPSHOT, message!.html);

		expect(readFileSync(EMAIL_SNAPSHOT, "utf8")).toBe(message!.html);
	});
});

describe("setting the new password", () => {
	test("saves it without signing in: only the new password signs in afterwards", async () => {
		const { email, token } = await accountWithLink("Fábio Nunes");

		const res = await resetPassword(token);

		expect(res.status).toBe(200);
		expect(res.body).toEqual({ status: true });
		expect(res.headers["set-cookie"]).toBeUndefined();
		expect((await signIn(email, PASSWORD)).status).toBe(401);
		expect((await signIn(email, NEW_PASSWORD)).status).toBe(200);
	});

	test("deletes every earlier session of the account", async () => {
		const { userId, token } = await accountWithLink("Gabriela Costa");
		const sessionsOf = () =>
			db.select().from(session).where(eq(session.userId, userId));
		expect(await sessionsOf()).not.toEqual([]);

		await resetPassword(token);

		expect(await sessionsOf()).toEqual([]);
	});

	test("a link works once: the second use answers INVALID_TOKEN", async () => {
		const { token } = await accountWithLink("Heitor Lima");
		expect((await resetPassword(token)).status).toBe(200);

		const second = await resetPassword(token, "parede-de-gesso-azul-41");

		expect(second.status).toBe(400);
		expect(codeOf(second)).toBe("INVALID_TOKEN");
	});

	test("an expired link answers INVALID_TOKEN", async () => {
		const { userId, token } = await accountWithLink("Igor Alves");
		await db
			.update(verification)
			.set({ expiresAt: new Date(Date.now() - 1000) })
			.where(eq(verification.value, userId));

		const res = await resetPassword(token);

		expect(res.status).toBe(400);
		expect(codeOf(res)).toBe("INVALID_TOKEN");
	});

	test("an unknown link answers INVALID_TOKEN", async () => {
		const res = await resetPassword("nAoExIsTeNeNhUmLiNkAsSiM");

		expect(res.status).toBe(400);
		expect(codeOf(res)).toBe("INVALID_TOKEN");
	});

	test("a guessable password is refused and the link keeps working", async () => {
		const { token } = await accountWithLink("Julia Rocha");

		const guessable = await resetPassword(token, "bluprint123");

		expect(guessable.status).toBe(400);
		expect(codeOf(guessable)).toBe("PASSWORD_TOO_GUESSABLE");
		expect((await resetPassword(token)).status).toBe(200);
	});
});
