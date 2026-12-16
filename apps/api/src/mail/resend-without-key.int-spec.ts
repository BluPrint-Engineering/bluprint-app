import { Server } from "node:http";
import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { bootApp } from "../../test/boot-app";
import { inviteMessage } from "../../test/fixtures/mail-fixtures";
import { StandInServer, startStandInServer } from "../../test/mail-support";
import { MailService } from "./mail.service";

let app: INestApplication;
let resend: StandInServer;

beforeAll(async () => {
	resend = await startStandInServer();
	process.env.MAIL_TRANSPORT = "resend";
	process.env.RESEND_API_KEY = "";
	process.env.RESEND_API_URL = resend.url;
	const { AppModule } = await import("../app.module.js");

	const moduleRef = await Test.createTestingModule({
		imports: [AppModule],
	}).compile();
	app = await bootApp(moduleRef);
});

afterAll(async () => {
	await app.close();
	await resend.close();
});

describe("with MAIL_TRANSPORT=resend and a blank RESEND_API_KEY", () => {
	test("the API boots and answers", async () => {
		const res = await request(app.getHttpServer() as Server).get("/api/health");

		expect(res.status).toBe(200);
	});

	test("each send fails with not_configured without calling Resend", async () => {
		await expect(
			app.get(MailService).send(inviteMessage()),
		).rejects.toMatchObject({ reason: "not_configured" });
		expect(resend.requests).toHaveLength(0);
	});
});
