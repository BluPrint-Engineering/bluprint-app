import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { bootApp } from "../../test/boot-app";
import { inviteMessage } from "../../test/fixtures/mail-fixtures";
import { AppModule } from "../app.module";
import { MailService } from "./mail.service";
import { MemoryMailTransport } from "./transports/memory-mail-transport";

describe("MailModule in the app, with MAIL_TRANSPORT=memory from setup-env", () => {
	let app: INestApplication;

	beforeAll(async () => {
		const moduleRef = await Test.createTestingModule({
			imports: [AppModule],
		}).compile();
		app = await bootApp(moduleRef);
	});

	afterAll(async () => {
		await app.close();
	});

	test("what MailService sends lands in the MemoryMailTransport that app.get returns", async () => {
		const message = inviteMessage();

		const receipt = await app.get(MailService).send(message);

		expect(receipt.messageId).toMatch(/^memory-/);
		expect(app.get(MemoryMailTransport).sent).toEqual([message]);
	});
});
